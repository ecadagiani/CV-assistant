import AdminJSExpress from '@adminjs/express';
import * as AdminJSMongoose from '@adminjs/mongoose';
import AdminJS from 'adminjs';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';

import { ADMIN_PASSWORD, ADMIN_ROOT_PATH, ADMIN_USER, API_URL, IS_PRODUCTION } from '../config/index.ts';
import { getStats } from '../controllers/dbController/stats/index.ts';
import { logError } from '../utils/logger/index.ts';
import { genRandomString } from '../utils/string/index.ts';
import { componentLoader, Components } from './components.ts';
import { registerReactCompiler } from './reactCompiler.ts';
import BanResource from './resourceBan/ban.ts';
import ConversationResource from './resourceConversation/conversation.ts';
import KnowledgeResource from './resourceKnowledge/knowledge.ts';
import llmLimiterResource from './resourceLlmLimiter/llmLimiter.ts';
import MessageResource from './resourceMessage/message.ts';
import SemanticCacheResource from './resourceSemanticCache/semanticCache.ts';
import SettingResource from './resourceSetting/setting.ts';
import UserResource from './resourceUser/user.ts';

AdminJS.registerAdapter({
  Resource: AdminJSMongoose.Resource,
  Database: AdminJSMongoose.Database,
});

type SessionStoreOptions = Parameters<typeof MongoStore.create>[0];

const authenticate = (email: string, password: string) => {
  const DEFAULT_ADMIN = {
    email: ADMIN_USER,
    password: ADMIN_PASSWORD,
  };
  if (email === DEFAULT_ADMIN.email && password === DEFAULT_ADMIN.password) {
    return DEFAULT_ADMIN;
  }
  return null;
};

export function startAdminJS() {
  const sessionStore = MongoStore.create({
    // The MongoDB driver of Mongoose and the one connect-mongo is typed against are two installed versions
    client: mongoose.connection.getClient() as unknown as NonNullable<SessionStoreOptions['client']>,
    collectionName: 'sessionAdminJS',
    stringify: false,
    autoRemove: 'interval',
    autoRemoveInterval: 1,
  });

  const sessionSecret = genRandomString(20);

  // Set wherever the API runs: api/index.ts mounts the router on the same path
  const rootPath = String(ADMIN_ROOT_PATH);
  const adminJS = new AdminJS({
    rootPath,
    loginPath: `${rootPath}/login`,
    logoutPath: `${rootPath}/logout`,
    componentLoader,
    resources: [
      UserResource,
      ConversationResource,
      MessageResource,
      SemanticCacheResource,
      llmLimiterResource,
      BanResource,
      SettingResource,
      KnowledgeResource,
    ],
    // in production, we use bin/bundleAdmin.ts to bundle the adminjs assets, and serve them from the API
    ...(IS_PRODUCTION && { assetsCDN: `${String(API_URL)}${rootPath}-bundle/` }),
    assets: {
      styles: [
        `${rootPath}-static/messageView.css`,
        `${rootPath}-static/conversationView.css`,
        `${rootPath}-static/semanticCacheView.css`,
        `${rootPath}-static/userView.css`,
        `${rootPath}-static/reactJsonViewLite.css`,
      ],
    },
    dashboard: {
      component: Components.Dashboard,
      handler: async () => {
        try {
          return await getStats();
        } catch (e) {
          void logError({}, 'Error getting stats for admin dashboard:', e);
          return null;
        }
      },
    },
  });

  registerReactCompiler();
  if (IS_PRODUCTION) {
    // in production, we bundle adminjs assets in image creation
    void adminJS.initialize();
  } else {
    void adminJS.watch();
  }

  const adminRouter = AdminJSExpress.buildAuthenticatedRouter(
    adminJS,
    {
      authenticate,
      cookieName: 'adminjs',
      cookiePassword: sessionSecret,
    },
    null,
    {
      name: 'adminjs',
      store: sessionStore,
      secret: sessionSecret,
      resave: true,
      saveUninitialized: true,
      cookie: {
        httpOnly: IS_PRODUCTION,
        secure: IS_PRODUCTION,
      },
    },
  );

  return {
    adminJS,
    adminRouter,
  };
}

export default startAdminJS;
