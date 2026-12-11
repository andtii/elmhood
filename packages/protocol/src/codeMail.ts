// The mail with a sign-in code.
import { CODE_SECONDS } from './signinTypes.ts';

export const MAIL_FROM = { email: 'konto@elmhood.com', name: 'Elmhood' };

export function codeMail(code: string): { subject: string; text: string; html: string } {
    const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
    const lines = [
        `Skriv koden i spelet för att logga in. Den gäller i ${CODE_SECONDS / 60} minuter.`,
        'Ge den inte till någon annan: den som har koden kommer in på ditt konto. Har du inte bett om den kan du strunta i det här mailet.',
    ];
    return {
        subject: `${spaced} är din kod till Elmhood`,
        text: `Din kod till Elmhood: ${spaced}\n\n${lines.join('\n\n')}\n\nhttps://elmhood.com\n`,
        html: `<!DOCTYPE html><html lang="sv"><body style="margin:0;padding:32px 16px;background:#F6EFE4;color:#2E3A5C;font:16px/1.5 system-ui,sans-serif"><div style="max-width:420px;margin:0 auto">`
            + `<p>Din kod till Elmhood:</p><p style="font-size:36px;font-weight:700;letter-spacing:4px;margin:8px 0 20px">${spaced}</p>${lines.map((l) => `<p>${l}</p>`).join('')}`
            + `<p><a href="https://elmhood.com" style="color:#8e2b20">elmhood.com</a></p></div></body></html>`,
    };
}
