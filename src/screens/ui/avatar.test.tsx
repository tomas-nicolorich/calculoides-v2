// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar, AvatarGroup } from './avatar.tsx';

describe('Avatar', () => {
  it.each([
    ['Tomas', 'TO'],
    ['alice', 'AL'],
    ['  bruno', 'BR'],
    ['Ada Lovelace', 'AL'],
  ])('shows initials for %j: %s', (name, initials) => {
    render(<Avatar name={name} colorIndex={0} />);

    expect(screen.getByText(initials)).toBeInTheDocument();
  });

  it('shows the full name on hover', () => {
    render(<Avatar name="Carla" colorIndex={0} />);

    expect(screen.getByText('CA')).toHaveAttribute('title', 'Carla');
  });

  it('gives each position its own colour, and starts over after ten', () => {
    render(
      <>
        <Avatar name="Ana" colorIndex={0} />
        <Avatar name="Beto" colorIndex={1} />
        <Avatar name="Kai" colorIndex={10} />
      </>,
    );

    expect(screen.getByText('AN').style.background).toBe('var(--color-member-1)');
    expect(screen.getByText('BE').style.background).toBe('var(--color-member-2)');
    expect(screen.getByText('KA').style.background).toBe('var(--color-member-1)');
  });
});

function group(...names: string[]): void {
  render(
    <AvatarGroup max={3}>
      {names.map((name, index) => (
        <Avatar key={name} name={name} colorIndex={index} />
      ))}
    </AvatarGroup>,
  );
}

describe('AvatarGroup', () => {
  it('shows every avatar, and no count, up to the maximum', () => {
    group('Ana', 'Beto');

    expect(screen.getByText('AN')).toBeInTheDocument();
    expect(screen.getByText('BE')).toBeInTheDocument();
    expect(screen.queryByText(/^\+/u)).not.toBeInTheDocument();
  });

  it('counts the ones that do not fit', () => {
    group('Ana', 'Beto', 'Carla', 'Dario', 'Elsa');

    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(screen.queryByText('DA')).not.toBeInTheDocument();
    expect(screen.queryByText('EL')).not.toBeInTheDocument();
  });
});
