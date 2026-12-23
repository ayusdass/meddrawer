/** How many pictures components/Avatar.tsx can draw. */
export const AVATARS = 12;

/** Account ids are random, so this is a random picture that stays the same for that person. */
export const avatarFor = (userId: string) => parseInt(userId.slice(-8), 16) % AVATARS;
