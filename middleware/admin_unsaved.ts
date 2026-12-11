import type { IncomingMessage } from 'node:http';
import { chosenLocale, languageOf, sendPage, themeOf } from '../lib/admin_html.ts';
import type { Section } from '../lib/admin_html.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import type { AppResponse } from '../lib/context.ts';
import { h } from '../lib/html.ts';
import { attentionOf } from '../lib/status.ts';

// The answer to a kick, a Kick all or a revoke that has taken effect but could
// not be saved in the state database (lib/store.ts, saveNow). It is not the
// usual quiet return to the page: the admin must know that a restart would
// undo it, and do it again once the database can be written.
export const sendUnsaved = (
    ctx: AdminContext,
    req: IncomingMessage,
    res: AppResponse,
    section: Section,
    next: string,
): void => {
    const i = languageOf(req, ctx);
    const { t } = i;
    sendPage(res, {
        title: t('unsaved.title'),
        section,
        here: next,
        csrfToken: ctx.csrfToken,
        theme: themeOf(req, ctx),
        automaticLanguage: chosenLocale(req, ctx) === undefined,
        attention: attentionOf(ctx),
        i,
        status: 500,
        body: h`<section class="card"><p class="error" role="alert">${t('unsaved.body')}</p>
<p><a class="button" href="${next}">${t('unsaved.continue')}</a> <a href="/admin/status">${t('nav.status')}</a></p></section>`,
    });
};
