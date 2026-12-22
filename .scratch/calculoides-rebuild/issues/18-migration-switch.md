# Migration, switch and rollback

Type: grilling
Label: wayfinder:grilling
Status: open
Blocked by: 02, 03, 17

## Question

How do the data and users move, and how do we go back if something is wrong?

Starting point: freeze the old app, copy the data, compare each group's totals, open the new app. Downtime is fine. Decide how the old app is frozen, which totals must match given that the period rule may change them, how Tomas reviews the category restrictions, how the domain moves, how long the old app and its database stay available, and what happens to data entered in the new app if we roll back.
