// Tropika Kickoff hand-in program.
// Copies game/ and screenshots/ from beside this file into the output
// directory (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it)
// and writes dossier.json with the kit's buildDossier library.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handInGame(): void {
  const repoDir = dirname(fileURLToPath(import.meta.url));
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  for (const part of ["game", "screenshots"]) {
    if (!existsSync(join(repoDir, part))) {
      console.error(`tropika-kickoff: missing ${part}/ beside main.ts, cannot hand in`);
      process.exitCode = 1;
      return;
    }
  }
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, "game"), join(outputDir, "game"), { recursive: true });
  cpSync(join(repoDir, "screenshots"), join(outputDir, "screenshots"), {
    recursive: true,
  });
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, CAPS);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`tropika-kickoff: could not build dossier.json: ${reason}`);
    process.exitCode = 1;
    return;
  }
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(
    `tropika-kickoff: game, screenshots and dossier.json (${dossier.length} bytes) written to ${outputDir}`,
  );
}

handInGame();
