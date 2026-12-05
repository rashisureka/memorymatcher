import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const fileQueues = new Map();

export async function readJsonFile(file, fallback, parse = (value) => value) {
  try {
    return parse(JSON.parse(await readFile(file, "utf8")));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

export function updateJsonFile(file, fallback, parse, update) {
  const previous = fileQueues.get(file) || Promise.resolve();
  const operation = previous.catch(() => {}).then(async () => {
    const current = await readJsonFile(file, fallback, parse);
    const next = await update(current);
    await mkdir(path.dirname(file), { recursive: true });
    const temporaryFile = `${file}.${process.pid}.${randomUUID()}.tmp`;
    await writeFile(temporaryFile, `${JSON.stringify(next, null, 2)}\n`, "utf8");
    await rename(temporaryFile, file);
    return next;
  });
  fileQueues.set(file, operation);
  return operation.finally(() => {
    if (fileQueues.get(file) === operation) fileQueues.delete(file);
  });
}
