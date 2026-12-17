import 'reflect-metadata';
import {Body,Controller,Get,Post,Patch,Delete,Param,Query,Headers,Module,HttpException,UseFilters,Catch,ArgumentsHost,ExceptionFilter} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {NestExpressApplication} from '@nestjs/platform-express';
import helmet from 'helmet';
import {resolve} from 'node:path';
import {transaction,pool,parse,uuid,allow} from './db';
import {list,create,update,one,globalSearch,importRecords} from './resources';
import * as cmd from './commands';
import * as fulfillment from './fulfillment';
import * as iq from './intelligence';
import * as admin from './admin';
import * as recurring from './recurring';
import * as optional from './optional-services';
import * as payables from './payables';
import * as attachments from './attachments';
import * as operations from './operations';
import * as reports from './reports';
import * as automation from './automation';
import * as lots from './lots';
import * as commercial from './commercial';
import * as returns from './returns';
import * as studio from './studio';
import * as inbox from './inbox';
import * as builder from './report-builder';
import * as ledger from './ledger';
import * as workflow from './workflow';
import * as bank from './bank-matching';
import * as templates from './templates';
import {recommendations} from './recommendations';
import {reconcile} from './reconciliation';
import * as invitations from './invitations';
import * as legal from './legal';
import * as causeList from './cause-list';
import * as chamber from './chamber';
import * as legalReports from './legal-reports';
import * as legalBilling from './legal-billing';
import {legalHealth} from './legal-health';
import * as legalLogic from './legal-logic';
import * as caseBrief from './case-brief';
import * as clientRequirements from './client-requirements';
import * as legalWorkTasks from './legal-work-tasks';
import {mfaPolicy} from './mfa';
import {attachmentMode} from './scanner';
import type {Request,Response,NextFunction} from 'express';
@Catch()
class Errors implements ExceptionFilter{catch(e:any,h:ArgumentsHost){const r=h.switchToHttp().getResponse();if(e instanceof HttpException){r.status(e.getStatus()).json(e.getResponse());return;}if(['23503','23505','23514','40001','40P01','P0002','22023','22P02','22003','55P03'].includes(e?.code)){r.status(409).json({message:'Business constraint rejected the request; refresh or check values.'});return;}console.error('API error',e?.code||e?.name);r.status(500).json({message:'Internal server error'});}}
@Controller('v1')
@UseFilters(Errors)
class Api{
 @Get('health') async health(){await pool.query('SELECT 1');return {status:'ok'};}
 @Get('config') config(){return {supabaseUrl:process.env.SUPABASE_URL,anonKey:process.env.SUPABASE_ANON_KEY,attachmentMode:attachmentMode(),defaultWorkspace:process.env.MINDCRM_DEFAULT_WORKSPACE||null,mfaPolicy:mfaPolicy(),objectStorageEnabled:process.env.MINDCRM_OBJECT_STORAGE==='enabled',invitationsEnabled:process.env.MINDCRM_INVITES_ENABLED==='true',userCreationEnabled:process.env.MINDCRM_INVITES_ENABLED==='true'&&!!process.env.SUPABASE_SERVICE_ROLE_KEY&&!!process.env.MINDCRM_APP_URL};}
 @Get('invitations') invitations(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>invitations.list(c));}
 @Post('invitations') invite(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>invitations.create(c,b));}
 @Post('invitations/:id/revoke') revokeInvitation(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>invitations.revoke(c,parse(uuid,id)));}
 @Post('invitations/claim') claimInvitation(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return invitations.claim(a,t,b);}
 @Get('me') me(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,async c=>{const t=(await c.db.query('SELECT legal_name,base_currency,timezone FROM mindcrm.tenants WHERE id=$1',[c.tenant])).rows[0];const permissions=c.role==='Admin'?null:(await c.db.query('SELECT permission,scope FROM mindcrm.role_permissions WHERE tenant_id=$1 AND role_id=$2',[c.tenant,c.roleId])).rows;return {id:c.actor,role:c.role,tenant:c.tenant,workspace_name:t.legal_name,currency:t.base_currency,timezone:t.timezone,permissions};});}
 @Get('records/:resource') records(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Query('limit') l:string,@Query('offset') o:string){return transaction(a,t,c=>list(c,r,l,o));}
 @Get('search') search(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query('q') q:string){return transaction(a,t,c=>globalSearch(c,q));}
 @Get('records/:resource/:id') one(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Param('id') id:string){return transaction(a,t,c=>one(c,r,parse(uuid,id)));}
 @Post('records/:resource/import') importRecords(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Body() b:unknown){return transaction(a,t,c=>importRecords(c,r,b));}
 @Post('records/:resource') create(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Body() b:unknown){return transaction(a,t,c=>create(c,r,b));}
 @Patch('records/:resource/:id') update(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>update(c,r,parse(uuid,id),b));}
 @Get('analytics') analytics(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>iq.analytics(c));}
 @Get('duplicates') duplicates(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query('q') q:string){return transaction(a,t,c=>iq.duplicates(c,q));}
 @Post('leads/:id/score') score(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>iq.scoreLead(c,parse(uuid,id),b));}
 @Post('tasks/:id/complete') complete(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>iq.completeTask(c,parse(uuid,id),b));}
 @Post('leads/:id/qualify') qualify(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.qualify(c,parse(uuid,id),b));}
 @Post('leads/:id/convert') convert(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.convert(c,parse(uuid,id),b));}
 @Post('deals/:id/transition') stage(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.transitionDeal(c,parse(uuid,id),b));}
 @Post('documents') draft(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>cmd.createDraft(c,b));}
 @Get('documents/:id') detail(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>cmd.readDocument(c,parse(uuid,id)));}
 @Post('documents/:id/submit') submit(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.submit(c,parse(uuid,id),b));}
 @Post('documents/:id/advance') advance(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.advance(c,parse(uuid,id),b));}
 @Get('approvals/:id') approvalDetail(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>cmd.approvalDetail(c,parse(uuid,id)));}
 @Post('approvals/:id/withdraw') withdraw(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.withdrawApproval(c,parse(uuid,id),b));}
 @Post('leads/:id/follow-up') followup(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.scheduleLeadFollowup(c,parse(uuid,id),b));}
 @Post('approvals/:id/decide') approve(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.decide(c,parse(uuid,id),b));}
 @Post('quotations/:id/invoice') invoice(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.issueInvoice(c,parse(uuid,id),b));}
 @Post('quotations/:id/revise') revise(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.reviseQuote(c,parse(uuid,id),b));}
 @Get('invoices/:id/refundable-payments') refundable(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>cmd.refundablePayments(c,parse(uuid,id)));}
 @Post('invoices/:id/credit-note') credit(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.creditNote(c,parse(uuid,id),b));}
 @Post('payments/multi') multiPayment(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Headers('idempotency-key') key:string,@Body() b:unknown){return transaction(a,t,c=>cmd.multiPayment(c,b,key));}
 @Post('payments/:id/reverse') reverse(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>cmd.reversePayment(c,parse(uuid,id),b));}
 @Post('quotations/:id/recurring') contract(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>recurring.start(c,parse(uuid,id),b));}
 @Post('recurring/:id/generate') recur(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>recurring.generate(c,parse(uuid,id),b));}
 @Post('recurring/:id/cancel') cancelRecurring(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>recurring.cancel(c,parse(uuid,id),b));}
 @Post('invoices/:id/reserve') reserve(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.reserve(c,parse(uuid,id),b));}
 @Post('reservations/:id/release') release(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.release(c,parse(uuid,id),b));}
 @Post('lots') createLot(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>lots.createLot(c,b));}
 @Post('stock/adjust') adjust(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.adjustStock(c,b));}
 @Post('stock/transfer') transfer(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.transfer(c,b));}
 @Post('payments') pay(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Headers('idempotency-key') k:string,@Body() b:unknown){return transaction(a,t,c=>cmd.postPayment(c,b,k));}
 @Post('requisitions/:id/purchase-order') requisition(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.requisitionPO(c,parse(uuid,id),b));}
 @Post('purchase-orders/:id/accept') acceptPO(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.acceptPO(c,parse(uuid,id),b));}
 @Post('purchase-orders/:id/receive-batch') receiveBatch(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.fulfillBatch(c,parse(uuid,id),b,'receive'));}
 @Post('invoices/:id/deliver-batch') deliverBatch(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.fulfillBatch(c,parse(uuid,id),b,'deliver'));}
 @Post('purchase-orders/:id/receive') receivePO(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.receivePO(c,parse(uuid,id),b));}
 @Post('invoices/:id/deliver') deliver(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>fulfillment.deliverInvoice(c,parse(uuid,id),b));}
 @Get('settings') settings(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>admin.settings(c));}
 @Post('settings') branding(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>admin.updateSettings(c,b));}
 @Get('admin') admin(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>admin.listAdmin(c));}
 @Post('admin/roles') role(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>admin.createRole(c,b));}
 @Post('admin/members/:id') member(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>admin.memberUpdate(c,parse(uuid,id),b));}
 @Post('admin/rules') rule(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>admin.rule(c,b));}
 @Post('admin/rules/:id/disable') disable(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>admin.disableRule(c,parse(uuid,id)));}
 @Get('integrations') integrations(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>admin.integrations(c));}
 @Post('integrations') integrationDraft(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>admin.integrationDraft(c,b));}
 @Get('features') features(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>optional.features(c));}
 @Post('features') enable(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>optional.setFeatures(c,b));}
 @Post('mind-iq/summary') summary(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>optional.summary(c,b));}
 @Post('integrations/:id/review') reviewDraft(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>optional.reviewDraft(c,parse(uuid,id),b));}
 @Get('integrations/:id/export') exportDraft(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>optional.exportDraft(c,parse(uuid,id)));}
 @Post('integrations/:id/dispatch') dispatch(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>optional.dispatch(c,parse(uuid,id),b));}
 @Post('supplier-bills') supplierBill(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>payables.createBill(c,b));}
 @Post('supplier-bills/:id/pay') supplierPayment(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>payables.payBill(c,parse(uuid,id),b));}
 @Post('supplier-payments/:id/reverse') supplierReverse(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>payables.reverse(c,parse(uuid,id),b));}
 @Get('documents/:id/attachments') attachments(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>attachments.list(c,parse(uuid,id)));}
 @Post('documents/:id/attachments') uploadAttachment(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>attachments.upload(c,parse(uuid,id),b));}
 @Post('documents/:id/attachments/:attachment/archive') archiveAttachment(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Param('attachment') file:string){return transaction(a,t,c=>attachments.archive(c,parse(uuid,id),parse(uuid,file)));}
 @Get('documents/:id/attachments/:attachment') downloadAttachment(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Param('attachment') file:string){return transaction(a,t,c=>attachments.download(c,parse(uuid,id),parse(uuid,file)));}
 @Post('leads/auto-assign') autoAssign(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>operations.autoAssign(c,b));}
 @Get('reminders') reminders(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>operations.reminders(c));}
 @Get('legal/today') legalToday(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legal.today(c,q));}
 @Get('legal/needs-date') legalNeedsDate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legal.needsDate(c,q));}
 @Get('legal/conflicts') legalConflicts(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query('q') q:string){return transaction(a,t,c=>legal.conflicts(c,q));}
 @Get('legal/fees') legalFees(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>legal.fees(c));}
 @Get('legal/pull-list') legalPullList(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legal.pullList(c,q));}
 @Get('legal/clients') legalClients(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legal.listClients(c,q));}
 @Post('legal/clients') legalClientCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>legal.createClient(c,b));}
 @Patch('legal/clients/:id') legalClientUpdate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legal.updateClient(c,parse(uuid,id),b));}
 @Delete('legal/clients/:id') legalClientDeactivate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legal.deactivateClient(c,parse(uuid,id)));}
 @Get('legal/clients/:id/portal-links') legalPortalLinks(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legal.listPortalLinks(c,parse(uuid,id)));}
 @Post('legal/clients/:id/portal-links') legalPortalLinkCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legal.createPortalLink(c,parse(uuid,id),b));}
 @Post('legal/portal-links/:id/revoke') legalPortalLinkRevoke(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legal.revokePortalLink(c,parse(uuid,id)));}
 @Get('legal/portal/:token') legalPortalView(@Param('token') token:string){return legal.portalView(token);}
 @Post('legal/matters/:id/file') legalFileMatter(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legal.fileMatter(c,parse(uuid,id),b));}
 @Post('legal/cases/:id/dispose') legalDisposeCase(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legal.disposeCase(c,parse(uuid,id),b));}
 @Get('legal/cause-list/confirm') legalCauseConfirmQueue(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>causeList.confirmQueue(c,q));}
 @Post('legal/cause-list/confirm/:id') legalCauseConfirmDecide(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>causeList.decideConfirm(c,parse(uuid,id),b));}
 @Get('legal/cause-list/today') legalCauseToday(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>causeList.listedToday(c,q));}
 @Post('legal/cause-list/run') legalCauseRun(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return causeList.runRoute(a,t,b);}
 @Get('legal/board') legalBoard(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>chamber.caseBoard(c,q));}
 @Get('legal/clients-board') legalClientsBoard(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>chamber.clientBoard(c,q));}
 @Get('legal/reminders') legalReminders(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>chamber.remindersDue(c));}
 @Post('legal/reminders/hearings') legalQueueHearings(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>chamber.queueHearingReminders(c,b));}
 @Get('legal/handlers') legalHandlers(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>chamber.handlerLoad(c));}
 @Patch('legal/cases/:id/next-action') legalNextAction(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>chamber.setNextAction(c,parse(uuid,id),b));}
 @Post('legal/cases/:id/handover') legalHandover(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>chamber.handoverCase(c,parse(uuid,id),b));}
 @Get('legal/cases/:id/timeline') legalTimeline(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Query() q:Record<string,string>){return transaction(a,t,c=>chamber.caseTimeline(c,parse(uuid,id),q));}
 @Get('legal/cases/:id/checklist') legalChecklist(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>chamber.listChecklist(c,parse(uuid,id)));}
 @Post('legal/cases/:id/checklist/seed') legalChecklistSeed(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:any){return transaction(a,t,c=>chamber.seedChecklist(c,parse(uuid,id),b?.labels));}
 @Post('legal/cases/:id/checklist') legalChecklistAdd(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>chamber.addChecklistItem(c,parse(uuid,id),b));}
 @Patch('legal/checklist/:id') legalChecklistUpdate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>chamber.updateChecklistItem(c,parse(uuid,id),b));}
 @Get('legal/notifications') legalNotifications(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>chamber.listNotifications(c,q));}
 @Post('legal/notifications') legalNotificationCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>chamber.createNotification(c,b));}
 @Patch('legal/notifications/:id') legalNotificationMark(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>chamber.markNotification(c,parse(uuid,id),b));}
 @Get('legal/diary') legalDiary(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalReports.courtDiary(c,q));}
 @Get('legal/clients/:id/history') legalClientHistory(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalReports.clientHistory(c,parse(uuid,id)));}
 @Get('legal/reports') legalReport(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalReports.generateReport(c,q));}
 @Get('legal/file-register') legalFileRegister(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalReports.clientFileRegister(c,q));}
 @Get('legal/cause-list/parity') legalCauseParity(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalReports.causeListParity(c,q));}
 @Post('legal/cases/:id/quotations') legalCaseQuotation(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalBilling.createCaseQuotation(c,parse(uuid,id),b));}
 @Post('legal/cases/:id/invoices') legalCaseInvoice(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalBilling.createCaseInvoice(c,parse(uuid,id),b));}
 @Post('legal/cases/:id/payments') legalCasePayment(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Headers('idempotency-key') k:string,@Body() b:unknown){return transaction(a,t,c=>legalBilling.recordCasePayment(c,parse(uuid,id),b));}
 @Get('legal/cases/:id/billing') legalCaseBilling(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalBilling.caseBilling(c,parse(uuid,id)));}
 @Get('legal/clients/:id/billing') legalClientBilling(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalBilling.clientBilling(c,parse(uuid,id)));}
 @Get('legal/payments/:id/receipt') legalFeeReceipt(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalBilling.feeReceiptData(c,parse(uuid,id)));}
 @Get('legal/health') legalHealthRoute(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,async c=>{await allow(c,'legal:read');return legalHealth(c.db,{tenantId:c.tenant});});}
 @Post('legal/clients/:id/retainer/deposit') legalRetainerDeposit(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalLogic.retainerDeposit(c,parse(uuid,id),b));}
 @Post('legal/clients/:id/retainer/refund') legalRetainerRefund(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalLogic.retainerRefund(c,parse(uuid,id),b));}
 @Post('legal/clients/:id/retainer/apply') legalRetainerApply(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalLogic.retainerApply(c,parse(uuid,id),b));}
 @Get('legal/clients/:id/retainer') legalRetainer(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Query() q:Record<string,unknown>){return transaction(a,t,c=>legalLogic.retainerStatement(c,parse(uuid,id),q));}
 @Get('legal/deadline-templates') legalDeadlineTemplates(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>legalLogic.listDeadlineTemplates(c));}
 @Post('legal/deadline-templates') legalDeadlineTemplateCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>legalLogic.createDeadlineTemplate(c,b));}
 @Post('legal/cases/:id/deadlines/generate') legalDeadlinesGenerate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalLogic.generateCaseDeadlines(c,parse(uuid,id),b));}
 @Post('legal/cases/:id/deadlines') legalDeadlineCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalLogic.createCaseDeadline(c,parse(uuid,id),b));}
 @Get('legal/cases/:id/deadlines') legalCaseDeadlines(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalLogic.listCaseDeadlines(c,parse(uuid,id)));}
 @Patch('legal/deadlines/:id') legalDeadlineUpdate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalLogic.updateDeadlineStatus(c,parse(uuid,id),b));}
 @Get('legal/deadlines/attention') legalDeadlinesAttention(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,unknown>){return transaction(a,t,c=>legalLogic.deadlinesNeedingAttention(c,q));}
 @Post('legal/cases/:id/hearing-outcome') legalHearingOutcome(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalLogic.recordHearingOutcome(c,parse(uuid,id),b));}
 @Get('legal/cases/:id/hearing-outcomes') legalHearingOutcomes(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalLogic.listHearingOutcomes(c,parse(uuid,id)));}
 @Get('legal/cases/:id/health') legalCaseHealth(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalLogic.caseHealth(c,parse(uuid,id)));}
 @Get('legal/case-health') legalChamberHealth(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,unknown>){return transaction(a,t,c=>legalLogic.chamberCaseHealth(c,q));}
 @Get('legal/cases/:id/brief') legalCaseBrief(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Query() q:Record<string,unknown>){return transaction(a,t,c=>caseBrief.caseBrief(c,parse(uuid,id),q));}
 @Post('legal/archive/:kind/:id') legalArchive(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('kind') kind:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>clientRequirements.archiveItem(c,kind,parse(uuid,id),b));}
 @Get('legal/work-tasks') legalWorkTaskList(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalWorkTasks.list(c,q));}
 @Post('legal/work-tasks') legalWorkTaskCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>legalWorkTasks.create(c,b));}
 @Patch('legal/work-tasks/:id') legalWorkTaskUpdate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalWorkTasks.update(c,parse(uuid,id),b));}
 @Delete('legal/work-tasks/:id') legalWorkTaskArchive(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalWorkTasks.archive(c,parse(uuid,id)));}
 @Get('legal/hr/staff') legalHrStaff(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>clientRequirements.listStaff(c));}
 @Post('legal/hr/staff') legalHrStaffUpsert(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>clientRequirements.upsertStaffProfile(c,b));}
 @Get('legal/hr/attendance') legalHrAttendance(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>clientRequirements.listAttendance(c,q));}
 @Post('legal/hr/attendance') legalHrAttendanceUpsert(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>clientRequirements.recordAttendance(c,b));}
 @Get('legal/hr/leave') legalHrLeave(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>clientRequirements.listLeave(c,q));}
 @Post('legal/hr/leave') legalHrLeaveCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>clientRequirements.requestLeave(c,b));}
 @Patch('legal/hr/leave/:id') legalHrLeaveDecide(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>clientRequirements.decideLeave(c,parse(uuid,id),b));}
 @Get('legal/hr/summary') legalHrSummary(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>clientRequirements.hrSummary(c,q));}
 @Get('legal/:resource') legalList(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legal.listEntity(c,r,q));}
 @Post('legal/:resource') legalCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Body() b:unknown){return transaction(a,t,c=>legal.createEntity(c,r,b));}
 @Patch('legal/:resource/:id') legalUpdate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legal.updateEntity(c,r,parse(uuid,id),b));}
 @Post('admin/roles/:id') updateRole(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>admin.updateRole(c,parse(uuid,id),b));}
 @Get('reports') report(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query('from') from:string,@Query('to') to:string){return transaction(a,t,c=>reports.report(c,{from,to}));}
 @Post('targets') target(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>reports.target(c,b));}
 @Get('automation') automation(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>automation.settings(c));}
 @Post('automation/settings') automationSettings(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>automation.configure(c,b));}
 @Post('automation/run') automationRun(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>automation.run(c,'manual'));}
 @Get('audit') auditLog(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,async c=>{await allow(c,'audit:read');return (await c.db.query('SELECT id,actor_id,action,entity_type,entity_id,created_at FROM mindcrm.audit_events WHERE tenant_id=$1 ORDER BY created_at DESC,id DESC LIMIT 100',[c.tenant])).rows;});}
 @Get('subscription') subscription(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>commercial.subscription(c));}
 @Get('contribution') contribution(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>commercial.contribution(c));}
 @Get('quotations/:id/proposal') proposal(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>commercial.proposal(c,parse(uuid,id)));}
 @Post('challans/:id/return') returnStock(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>returns.receiveReturn(c,parse(uuid,id),b));}
 @Get('stock-returns/:id') stockReturn(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>returns.readReturn(c,parse(uuid,id)));}
 @Get('studio/fields') fieldDefinitions(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>studio.definitions(c));}
 @Post('studio/fields') createField(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>studio.createField(c,b));}
 @Post('studio/fields/:id/archive') archiveField(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>studio.archiveField(c,parse(uuid,id),b));}
 @Get('studio/values/:resource/:id') customValues(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Param('id') id:string){return transaction(a,t,c=>studio.readFields(c,r,parse(uuid,id)));}
 @Post('studio/values/:resource/:id/:field') customValue(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('resource') r:string,@Param('id') id:string,@Param('field') f:string,@Body() b:unknown){return transaction(a,t,c=>studio.setField(c,r,parse(uuid,id),parse(uuid,f),b));}
 @Post('studio/pipelines') newPipeline(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>studio.createPipeline(c,b));}
 @Get('board') board(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>studio.board(c));}
 @Get('preferences') preferences(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>studio.preferences(c));}
 @Post('preferences') savePreferences(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>studio.savePreferences(c,b));}
 @Get('inbox') inbox(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>inbox.inbox(c));}
 @Post('inbox/read') inboxRead(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>inbox.markRead(c,b));}
 @Post('report-builder/run') customReport(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>builder.execute(c,b));}
 @Get('report-builder/saved') savedReports(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>builder.saved(c));}
 @Post('report-builder/saved') saveReport(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>builder.save(c,b));}
 @Post('report-builder/saved/:id/remove') removeReport(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>builder.remove(c,parse(uuid,id)));}
 @Get('reconciliation') reconciliation(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>reconcile(c));}
 @Post('ledger/source/:id') ledgerSource(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>ledger.sourceDraft(c,parse(uuid,id),b));}
 @Get('ledger/statements') ledgerStatements(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query('from') from:string,@Query('to') to:string){return transaction(a,t,c=>ledger.statements(c,from,to));}
 @Get('ledger') ledger(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>ledger.read(c));}
 @Post('ledger/accounts') ledgerAccount(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>ledger.account(c,b));}
 @Post('ledger/journals') ledgerDraft(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>ledger.draft(c,b));}
 @Get('ledger/journals/:id') ledgerDetail(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>ledger.detail(c,parse(uuid,id)));}
 @Post('ledger/journals/:id/post') ledgerPost(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>ledger.post(c,parse(uuid,id)));}
 @Post('ledger/journals/:id/reverse') ledgerReverse(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>ledger.reverse(c,parse(uuid,id),b));}
 @Get('ledger/balance') ledgerBalance(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query('to') to:string){return transaction(a,t,c=>ledger.balance(c,to));}
 @Post('ledger/close') ledgerClose(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>ledger.close(c,b));}
 @Get('workflow') workflowRules(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>workflow.listRules(c));}
 @Post('workflow') workflowCreate(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>workflow.create(c,b));}
 @Post('workflow/:id/toggle') workflowToggle(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>workflow.toggle(c,parse(uuid,id),b));}
 @Post('workflow/run') workflowRun(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>workflow.run(c));}
 @Get('bank') bankList(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>bank.list(c));}
 @Post('bank/statement') bankStatement(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Body() b:unknown){return transaction(a,t,c=>bank.add(c,b));}
 @Get('bank/:id/candidates') bankCandidates(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>bank.candidates(c,parse(uuid,id)));}
 @Post('bank/:id/match') bankMatch(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>bank.match(c,parse(uuid,id),b));}
 @Post('bank/:id/unmatch') bankUnmatch(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>bank.unmatch(c,parse(uuid,id),b));}
 @Get('recommendations') recommendations(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>recommendations(c));}
 @Get('templates') templateList(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,c=>templates.list(c));}
 @Post('templates/:kind') templateSave(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('kind') k:string,@Body() b:unknown){return transaction(a,t,c=>templates.save(c,k,b));}
 @Get('documents/:id/print') documentPrint(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>templates.printable(c,parse(uuid,id)));}
 @Get('overview') overview(@Headers('authorization') a:string,@Headers('x-workspace') t:string){return transaction(a,t,async c=>{
 await allow(c,'dashboard:read');for(const r of ['leads','deals','invoices','approvals'])await allow(c,r+':read');
 const v=(await c.db.query(`SELECT t.base_currency currency,(SELECT count(*) FROM mindcrm.leads WHERE tenant_id=t.id AND status NOT IN ('converted','junk')) leads,
 (SELECT coalesce(sum(amount),0) FROM mindcrm.deals WHERE tenant_id=t.id AND closed_at IS NULL AND currency=t.base_currency) pipeline,
 (SELECT coalesce(sum(outstanding),0) FROM mindcrm.invoice_balances WHERE tenant_id=t.id AND currency=t.base_currency) outstanding,
 (SELECT count(*) FROM mindcrm.approval_requests WHERE tenant_id=t.id AND state='pending') approvals FROM mindcrm.tenants t WHERE id=$1`,[c.tenant])).rows[0];
 const breakdown=(await c.db.query(`SELECT currency,coalesce(sum(pipeline),0) pipeline,coalesce(sum(outstanding),0) outstanding FROM (
 SELECT currency,sum(amount) pipeline,0::numeric outstanding FROM mindcrm.deals WHERE tenant_id=$1 AND closed_at IS NULL GROUP BY currency
 UNION ALL SELECT currency,0::numeric,sum(outstanding) FROM mindcrm.invoice_balances WHERE tenant_id=$1 GROUP BY currency
 ) x GROUP BY currency ORDER BY currency`,[c.tenant])).rows;
 return {...v,breakdown};});}

}
@Module({controllers:[Api]})class AppModule{}
async function bootstrap(){mfaPolicy();if(process.env.MINDCRM_DEFAULT_WORKSPACE)parse(uuid,process.env.MINDCRM_DEFAULT_WORKSPACE);if(!process.env.DATABASE_URL||!process.env.SUPABASE_URL||!process.env.SUPABASE_ANON_KEY)throw new Error('Required deployment configuration missing');const runtime=(await pool.query("SELECT current_user AS name, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname=current_user")).rows[0];if(!runtime||runtime.rolsuper||runtime.rolbypassrls||runtime.rolcreaterole||runtime.rolcreatedb||runtime.name!=='mindcrm_runtime')throw new Error('API requires the dedicated least-privileged mindcrm_runtime role');const app=await NestFactory.create<NestExpressApplication>(AppModule,{logger:['error','warn','log']});app.useBodyParser('json',{limit:'800kb'});app.disable('x-powered-by');
/* CSP: legal.html inline JS/CSS extracted to legal.js/legal-ui.css, so
   scriptSrc/styleSrc are 'self' (+ Google Fonts CSS). Remaining unsafe-inline:
   scriptSrcAttr (onclick= handlers in legal.html/legal.js templates) and
   styleSrcAttr (style= attributes). TODO(security): refactor inline handlers
   to addEventListener/delegation and style attributes to classes, then drop
   both. Note legal-auth.html (standalone, unwired) still uses inline+CDN
   script and will not run under this policy. */
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],scriptSrcAttr:["'unsafe-inline'"],styleSrc:["'self'","https://fonts.googleapis.com"],styleSrcAttr:["'unsafe-inline'"],fontSrc:["'self'","https://fonts.gstatic.com"],connectSrc:["'self'",new URL(process.env.SUPABASE_URL).origin],imgSrc:["'self'","data:"],objectSrc:["'none'"],baseUri:["'self'"],formAction:["'self'"],frameAncestors:["'none'"],workerSrc:["'self'"],manifestSrc:["'self'"]}},
hsts:{maxAge:31536000,includeSubDomains:true,preload:true},noSniff:true,frameguard:{action:'deny'},referrerPolicy:{policy:'no-referrer'},crossOriginOpenerPolicy:{policy:'same-origin'},crossOriginResourcePolicy:{policy:'same-origin'}}));
app.use((_req:Request,res:Response,next:NextFunction)=>{res.setHeader('Permissions-Policy','camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');next();});// Basic single-process rate limiter. No trust of caller-supplied forwarding headers.
const rateLimit=Number(process.env.MINDCRM_RATE_LIMIT_PER_MINUTE||300);if(!Number.isInteger(rateLimit)||rateLimit<60||rateLimit>3000)throw new Error('Invalid API rate limit');
const limits=new Map<string,{count:number;until:number}>();
app.use('/v1',(req:Request,res:Response,next:NextFunction)=>{const now=Date.now();const sensitive=/\/(auth|login|invite|portal|mfa)(\/|$)/.test(req.path);const limit=sensitive?Math.min(30,rateLimit):rateLimit;const key=(req.socket.remoteAddress||'unknown')+(sensitive?':auth':'');if(limits.size>10000){for(const [k,v] of limits)if(v.until<now)limits.delete(k);if(limits.size>10000&&!limits.has(key)){res.status(429).json({message:'Rate limit capacity reached'});return;}}let entry=limits.get(key);if(!entry||entry.until<now){entry={count:0,until:now+60000};limits.set(key,entry);}if(++entry.count>limit){res.setHeader('Retry-After',Math.ceil((entry.until-now)/1000));res.status(429).json({message:'Too many requests'});return;}res.setHeader('Cache-Control','no-store');next();});
app.useStaticAssets(resolve(process.cwd(),'trial'),{index:'index.html'});app.enableShutdownHooks();await app.listen(Number(process.env.PORT||3000),'0.0.0.0');}
void bootstrap();
