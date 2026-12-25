/** CLI runner to download the upstream markdown pages into .cache/docs. */
import { DOCS_DIR, fetchDocs } from "../src/build/fetch-docs";

if (import.meta.main) await fetchDocs(process.argv[2] ?? DOCS_DIR);
