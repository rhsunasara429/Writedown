import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const agents = sqliteTable(
  "agents",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    name: text("name").notNull(),
    emoji: text("emoji").notNull().default(""),
    tagline: text("tagline").notNull().default(""),
    instructions: text("instructions").notNull(),
    skills: text("skills").notNull().default("[]"),
    theme: text("theme").notNull().default("midnight"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("agents_owner_idx").on(table.ownerId)]
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    agentId: text("agent_id").notNull(),
    role: text("role").notNull(),
    content: text("content").notNull(),
    artifacts: text("artifacts").notNull().default("[]"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("messages_agent_idx").on(table.agentId)]
);

export const uploads = sqliteTable(
  "uploads",
  {
    id: text("id").primaryKey(),
    agentId: text("agent_id").notNull(),
    filename: text("filename").notNull(),
    content: text("content").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("uploads_agent_idx").on(table.agentId)]
);
