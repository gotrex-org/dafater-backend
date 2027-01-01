"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminOnly = exports.ADMIN_KEY = void 0;
const common_1 = require("@nestjs/common");
exports.ADMIN_KEY = 'adminOnly';
const AdminOnly = () => (0, common_1.SetMetadata)(exports.ADMIN_KEY, true);
exports.AdminOnly = AdminOnly;
//# sourceMappingURL=admin.decorator.js.map