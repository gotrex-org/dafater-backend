"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = __importStar(require("bcryptjs"));
const users_repository_1 = require("./users.repository");
const ONLINE_MS = 125_000;
const OWNER_GRANTED = ['whatsapp'];
function grantViews(views, before, byOwner) {
    if (byOwner)
        return views;
    return [...views.filter((v) => !OWNER_GRANTED.includes(v)), ...OWNER_GRANTED.filter((v) => before.includes(v))];
}
function fmt(u) {
    const lastSeenAt = u.lastSeenAt ?? null;
    const online = !!lastSeenAt && Date.now() - new Date(lastSeenAt).getTime() < ONLINE_MS;
    return {
        id: u.uid,
        username: u.username ?? null,
        name: u.name,
        admin: u.admin,
        isPrimary: u.isPrimary,
        views: u.views,
        ledgerPartyIds: u.ledgerPartyIds ?? [],
        treasuryIds: u.treasuryIds ?? [],
        role: u.role,
        createdAt: u.createdAt,
        lastSeenAt,
        online,
        party: u.party ? { id: u.party.uid, name: u.party.name } : null,
    };
}
let UsersService = class UsersService {
    constructor(repo) {
        this.repo = repo;
    }
    async findAll(q) {
        const result = await this.repo.findAll(q);
        return { ...result, data: result.data.map((u) => ({ ...fmt(u), pinHash: undefined })) };
    }
    async create(dto, currentUser) {
        const { pin, partyId, username, ledgerPartyIds, treasuryIds, ...rest } = dto;
        const data = { ...rest, views: grantViews(dto.views ?? [], [], currentUser?.isPrimary), ledgerPartyIds: ledgerPartyIds ?? [], treasuryIds: treasuryIds ?? [], pinHash: await bcrypt.hash(pin, 10), ...(username ? { username } : {}) };
        if (partyId) {
            const party = await this.repo.findPartyByUid(partyId);
            data.partyId = party.id;
        }
        const user = await this.repo.create(data);
        return fmt(user);
    }
    async update(id, dto, currentUser) {
        const target = await this.assertCanTouchPrimary(id, currentUser);
        const { pin, partyId, username, ledgerPartyIds, treasuryIds, isPrimary: _ignore, ...rest } = dto;
        const data = { ...rest };
        if (rest.views !== undefined)
            data.views = grantViews(rest.views, target?.views ?? [], currentUser?.isPrimary);
        if (ledgerPartyIds !== undefined)
            data.ledgerPartyIds = ledgerPartyIds;
        if (treasuryIds !== undefined)
            data.treasuryIds = treasuryIds;
        if (username !== undefined)
            data.username = username || null;
        if (pin) {
            data.pinHash = await bcrypt.hash(pin, 10);
            data.tokenVersion = { increment: 1 };
        }
        if (partyId !== undefined) {
            if (partyId) {
                const party = await this.repo.findPartyByUid(partyId);
                data.partyId = party.id;
            }
            else {
                data.partyId = null;
            }
        }
        const user = await this.repo.update(id, data);
        return fmt(user);
    }
    async remove(id, currentUser) {
        const target = await this.repo.findByUid(id);
        if (target?.isPrimary)
            throw new common_1.ForbiddenException('لا يمكن حذف المستخدم الأساسي');
        const count = await this.repo.count();
        if (count <= 1)
            throw new common_1.BadRequestException('لا يمكن حذف آخر مستخدم');
        return this.repo.remove(id);
    }
    async assertCanTouchPrimary(id, currentUser) {
        const target = await this.repo.findByUid(id);
        if (target?.isPrimary && !currentUser?.isPrimary) {
            throw new common_1.ForbiddenException('لا يمكن تعديل المستخدم الأساسي');
        }
        return target;
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [users_repository_1.UsersRepository])
], UsersService);
//# sourceMappingURL=users.service.js.map