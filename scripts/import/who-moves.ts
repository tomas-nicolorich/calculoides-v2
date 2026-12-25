// Which of the old database's rows the import moves, and which categories are
// restricted. The comparison has its own rule (`compare/must-move.ts`), so that it
// can catch a wrong one here.
import type { Choice } from './answers.ts';
import type { OldCategory, OldData, OldGroup, OldMember } from './old-database.ts';

interface Restricted {
  category: OldCategory;
  group: OldGroup;
  /** The current Members who are linked to it, and those who aren't. */
  linked: OldMember[];
  leftOut: OldMember[];
  suggestion: Choice;
}

function restrictionOf(
  { category, group }: { category: OldCategory; group: OldGroup },
  { categoryLinks }: OldData,
  members: OldMember[],
): Restricted[] {
  const links = categoryLinks.filter((link) => link.categoryId === category.id);
  if (links.length === 0) {
    return [];
  }
  const linkedIds = new Set(links.map((link) => link.memberId));
  const ofGroup = members.filter((member) => member.groupId === group.id);
  const leftOut = ofGroup.filter((member) => !linkedIds.has(member.id));
  return [
    {
      category,
      group,
      linked: ofGroup.filter((member) => linkedIds.has(member.id)),
      leftOut,
      suggestion: leftOut.length === 0 ? 'everyone' : 'only these',
    },
  ];
}

/** The links to a Member of another Group, which the old calculation ignores too. */
function linksToOtherGroups(data: OldData, categories: OldCategory[]) {
  const groupOfMember = new Map(data.members.map((member) => [member.id, member.groupId]));
  const moving = new Map(categories.map((category) => [category.id, category]));
  return data.categoryLinks.flatMap(({ categoryId, memberId }) => {
    const category = moving.get(categoryId);
    return category === undefined || groupOfMember.get(memberId) === category.groupId
      ? []
      : [{ category, memberId }];
  });
}

/**
 * Everything but the Demo Group and what is in it. A User stays behind when
 * every Group they are in is the Demo Group, so one in no Group moves. With no
 * Demo Group named, everything moves.
 */
export function whoMoves(data: OldData, demoGroupId: string | null) {
  const groups = data.groups.filter((group) => group.id !== demoGroupId);
  const movingGroups = new Set(groups.map((group) => group.id));
  const members = data.members.filter((member) => movingGroups.has(member.groupId));
  const inAGroup = new Set(data.members.map((member) => member.userId));
  const inAMovingGroup = new Set(members.map((member) => member.userId));
  const moves = (id: string) => inAMovingGroup.has(id) || !inAGroup.has(id);
  const categories = data.categories.filter((category) => movingGroups.has(category.groupId));
  const goals = data.goals.filter((goal) => movingGroups.has(goal.groupId));
  const movingGoals = new Set(goals.map((goal) => goal.id));

  return {
    groups,
    demoGroup: data.groups.find((group) => group.id === demoGroupId),
    members,
    users: data.users.filter((user) => moves(user.id)),
    onlyInDemo: data.users.filter((user) => !moves(user.id)),
    inNoGroup: data.users.filter((user) => !inAGroup.has(user.id)),
    categories,
    restricted: groups.flatMap((group) =>
      categories
        .filter((category) => category.groupId === group.id)
        .flatMap((category) => restrictionOf({ category, group }, data, members)),
    ),
    ignoredLinks: linksToOtherGroups(data, categories),
    goals,
    contributions: data.contributions.filter(({ goalId }) => movingGoals.has(goalId)),
  };
}

export type Moving = ReturnType<typeof whoMoves>;
