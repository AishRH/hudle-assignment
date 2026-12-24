import { Lockers, Padlock } from "@lucasmarkes/hairline/react";

/** Line art beside the account forms: a padlock to log in, lockers to sign up. */
export default function AuthArt({ isNew }: { isNew: boolean }) {
  const Figure = isNew ? Lockers : Padlock;
  return <Figure key={String(isNew)} play theme="light" intensity={0.7} />;
}
