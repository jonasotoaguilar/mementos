import { createDomain, seedDemoData } from "@mementos/domain";

const dbPath = process.env.MEMENTOS_DB ?? ".mementos/mementos.db";
const uploadsDir = process.env.MEMENTOS_UPLOADS ?? ".mementos/uploads";

const domain = createDomain({ dbPath, uploadsDir });
try {
  console.log(JSON.stringify(seedDemoData(domain)));
} finally {
  domain.db.close();
}
