import { after, NextResponse } from 'next/server';
import { siteConfig } from '@/config/site';

/**
 * Free-trial requests: the visitor gets an answer at once and the request is
 * forwarded to FormSubmit (which emails contact.rabbitaitv) after the response.
 *
 * FormSubmit can be very slow: on 2026-12-16 its CORS preflight took 15-17 s and
 * the POST itself had not answered after 60 s, so visitors waited a minute or more
 * on "Sending..." and gave up. Here only this function waits, with a retry.
 */

// Time left for the forwarding after the response (Vercel Fluid compute).
export const maxDuration = 300;

const FORMSUBMIT_URL = `https://formsubmit.co/ajax/${siteConfig.contact.email}`;
/** Per-attempt timeouts: two attempts that fit in maxDuration. */
const ATTEMPT_TIMEOUTS_MS = [150_000, 120_000];

type Lead = {
    name: string;
    email: string;
    country: string;
    channels: string[];
    note: string;
};

function text(value: unknown, max: number): string {
    return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function parseLead(body: unknown): Lead | null {
    if (!body || typeof body !== 'object') return null;
    const b = body as Record<string, unknown>;
    const lead: Lead = {
        name: text(b.name, 120),
        email: text(b.email, 200),
        country: text(b.country, 60),
        channels: Array.isArray(b.channels)
            ? b.channels.filter((c): c is string => typeof c === 'string').map((c) => c.slice(0, 60)).slice(0, 20)
            : [],
        note: text(b.note, 1000),
    };
    if (!lead.name || !lead.country || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return null;
    return lead;
}

/** Same fields and email layout as the form used to post itself. */
function formSubmitPayload(lead: Lead) {
    return {
        _subject: `Free Trial Request - ${lead.name}`,
        _template: 'table',
        _captcha: 'false',
        // "Reply" in Gmail then goes to the customer, not back to our own address.
        _replyto: lead.email,
        Name: lead.name,
        Email: lead.email,
        Country: lead.country,
        'Channels wanted': lead.channels.length > 0 ? lead.channels.join(', ') : 'Not specified',
        Note: lead.note || 'No note',
    };
}

async function forwardToFormSubmit(lead: Lead): Promise<void> {
    const body = JSON.stringify(formSubmitPayload(lead));
    for (let i = 0; i < ATTEMPT_TIMEOUTS_MS.length; i++) {
        const started = Date.now();
        try {
            const res = await fetch(FORMSUBMIT_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    // What a visitor's browser sends from the form page.
                    Origin: siteConfig.url,
                    Referer: `${siteConfig.url}/`,
                    'User-Agent': 'Mozilla/5.0 (compatible; RabbitAITV-site/1.0)',
                },
                body,
                signal: AbortSignal.timeout(ATTEMPT_TIMEOUTS_MS[i]),
            });
            const data = (await res.json().catch(() => null)) as { success?: unknown; message?: unknown } | null;
            const secs = Math.round((Date.now() - started) / 1000);
            if (res.ok && (data?.success === 'true' || data?.success === true)) {
                console.log(`[free-trial] forwarded to FormSubmit in ${secs}s (attempt ${i + 1})`);
                return;
            }
            console.error(`[free-trial] FormSubmit refused in ${secs}s (attempt ${i + 1}): HTTP ${res.status} ${String(data?.message ?? '').slice(0, 200)}`);
        } catch (err) {
            const secs = Math.round((Date.now() - started) / 1000);
            console.error(`[free-trial] FormSubmit failed after ${secs}s (attempt ${i + 1}): ${String(err)}`);
        }
    }
    // Not delivered: keep the request in the logs so it can still be answered.
    console.error(`[free-trial] NOT DELIVERED: ${JSON.stringify(lead)}`);
}

export async function POST(request: Request) {
    const lead = parseLead(await request.json().catch(() => null));
    if (!lead) return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
    after(() => forwardToFormSubmit(lead));
    return NextResponse.json({ ok: true });
}
