"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seesTasks = void 0;
const TASK_USERS = ['محمود فرحات', 'مازن عامر'];
const seesTasks = (u) => u.role !== 'CUSTOMER' && (!!u.isPrimary || TASK_USERS.includes(u.name.replace(/\s+/g, ' ').trim()));
exports.seesTasks = seesTasks;
//# sourceMappingURL=tasks-access.js.map