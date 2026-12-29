import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { AuthToken } from '../dist/models/auth-token.js';
import { Category } from '../dist/models/category.js';
import { Interaction } from '../dist/models/interaction.js';
import { Invitation } from '../dist/models/invitation.js';
import { Membership } from '../dist/models/membership.js';
import { Notification } from '../dist/models/notification.js';
import { Payment } from '../dist/models/payment.js';
import { PlanEvent } from '../dist/models/plan-event.js';
import { Project } from '../dist/models/project.js';
import { ProjectStatus } from '../dist/models/project-status.js';
import { Prospect } from '../dist/models/prospect.js';
import { Session } from '../dist/models/session.js';
import { Stage } from '../dist/models/stage.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';
import { createLogger } from '../dist/utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

await connectDatabase(env, logger);

try {
  for (const model of [
    User,
    AuthToken,
    PlanEvent,
    Session,
    Workspace,
    Membership,
    Invitation,
    Stage,
    Category,
    Prospect,
    ProjectStatus,
    Project,
    Payment,
    Interaction,
    Notification,
    AuditLog,
  ]) {
    await model.createIndexes();
  }

  logger.info('Index selesai dibuat');
} finally {
  await disconnectDatabase();
}