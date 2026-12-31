import { readdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

import "./setup";

async function findIntegrationTestFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...await findIntegrationTestFiles(entryPath));
    } else if (
      entry.isFile() &&
      entry.name.endsWith(".test.ts")
    ) {
      files.push(entryPath);
    }
  }

  return files;
}

async function main() {
  const integrationDirectory = path.resolve("tests/integration");
  const testFiles = await findIntegrationTestFiles(integrationDirectory);

  if (testFiles.length === 0) {
    throw new Error(
      "No integration test files were found under tests/integration.",
    );
  }

  for (const testFile of testFiles) {
    await import(pathToFileURL(testFile).href);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
