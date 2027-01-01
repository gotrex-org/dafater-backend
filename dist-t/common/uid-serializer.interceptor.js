"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UidSerializerInterceptor = void 0;
exports.present = present;
const common_1 = require("@nestjs/common");
const operators_1 = require("rxjs/operators");
const FK_RELATIONS = {
    partyId: 'party',
    treasuryId: 'treasury',
    treasuryId2: 'treasury2',
    categoryId: 'category',
    commissionPartyId: 'commissionParty',
    freightTreasuryId: 'freightTreasury',
    teaTreasuryId: 'teaTreasury',
    invoiceId: 'invoice',
    dealId: 'deal',
    warehouseId: 'warehouse',
    productId: 'product',
    clientId: 'client',
    supplierId: 'supplier',
    manifestId: 'manifest',
    requestId: 'request',
    orderId: 'order',
    priceListId: 'priceList',
    partnerId: 'partner',
    chargeTypeId: 'chargeType',
    freightInvoiceId: 'freightInvoice',
    freightProductId: 'freightProduct',
};
let UidSerializerInterceptor = class UidSerializerInterceptor {
    intercept(_ctx, next) {
        return next.handle().pipe((0, operators_1.map)((data) => present(data)));
    }
};
exports.UidSerializerInterceptor = UidSerializerInterceptor;
exports.UidSerializerInterceptor = UidSerializerInterceptor = __decorate([
    (0, common_1.Injectable)()
], UidSerializerInterceptor);
function present(value) {
    if (Array.isArray(value))
        return value.map(present);
    if (value && typeof value === 'object' && !(value instanceof Date)) {
        const out = {};
        for (const [key, v] of Object.entries(value)) {
            out[key] = present(v);
        }
        if (typeof out.uid === 'string') {
            out.id = out.uid;
            delete out.uid;
        }
        for (const [fk, relation] of Object.entries(FK_RELATIONS)) {
            if (typeof out[fk] !== 'number')
                continue;
            const related = out[relation];
            out[fk] = related && typeof related.id === 'string' ? related.id : undefined;
            if (out[fk] === undefined)
                delete out[fk];
        }
        return out;
    }
    return value;
}
//# sourceMappingURL=uid-serializer.interceptor.js.map