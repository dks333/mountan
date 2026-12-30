import { Data } from "./sections/data.js";
import { Finale } from "./sections/finale.js";
import { Flow } from "./sections/flow.js";
import { Header } from "./sections/header.js";
import { Hero } from "./sections/hero.js";
import { Preview } from "./sections/preview.js";

export function Page() {
  return (
    <>
      <Header />
      <main className="scaled">
        <Hero />
        <Data />
        <Flow />
        <Preview />
        <Finale />
      </main>
    </>
  );
}
