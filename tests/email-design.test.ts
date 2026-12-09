import { test } from "node:test";
import assert from "node:assert/strict";
import {
  accountNoticeEmail, accountSuspendedEmail, changeEmailEmail, confirmSignupEmail,
  formatKosovoDateTime, magicLinkEmail, passwordChangedEmail,
  renderEmail, resetPasswordEmail, welcomeEmail, escapeHtml,
} from "../lib/email/design";

const link = "https://zgjoi.com/verifiko-emailin#token=abc123";

test("every template renders the shared Zgjoi layout in Albanian", () => {
  for (const content of [confirmSignupEmail(link), resetPasswordEmail(link), magicLinkEmail(link), changeEmailEmail(link),
    passwordChangedEmail(), welcomeEmail("https://zgjoi.com/"), accountNoticeEmail({ title: "Oferta e re", url: "https://zgjoi.com/llogaria/paneli" }), accountSuspendedEmail({ until: new Date("2026-12-10T22:59:00.000Z") })]) {
    const email = renderEmail(content);
    assert.match(email.subject, / \| Zgjoi$/);
    assert.match(email.html, /<html lang="sq">/);
    assert.match(email.html, />Zgjoi<\/div>/);
    assert.match(email.html, /Plus Jakarta Sans',Arial,Helvetica,sans-serif/);
    assert.match(email.html, /max-width:560px/);
    assert.match(email.html, /mailto:info@zgjoi\.com/);
    assert.match(email.html, /mos iu përgjigjni/);
    assert.doesNotMatch(email.html, /<script/i);
    assert.ok(email.text.includes(content.title));
  }
});

test("auth links are kept exactly, including the token fragment", () => {
  const email = renderEmail(confirmSignupEmail(link));
  assert.equal(email.subject, "Konfirmo emailin tënd | Zgjoi");
  assert.equal(email.html.split(`href="${link}"`).length - 1, 2);
  assert.ok(email.text.includes(link));
  assert.equal(renderEmail(resetPasswordEmail(link)).subject, "Rivendos fjalëkalimin | Zgjoi");
});

test("unsafe links and markup are refused or escaped", () => {
  assert.throws(() => renderEmail(confirmSignupEmail("javascript:alert(1)")));
  assert.throws(() => renderEmail(confirmSignupEmail("http://evil.example/x")));
  const notice = renderEmail(accountNoticeEmail({ title: "<b>x</b>", url: "https://zgjoi.com/llogaria/paneli" }));
  assert.ok(notice.html.includes(escapeHtml("<b>x</b>")));
  assert.ok(!notice.html.includes("<b>x</b>"));
});

test("the suspension email stays light, has no login button, and formats the Kosovo end date in Albanian", () => {
  const until = new Date("2026-12-10T22:59:00.000Z");
  assert.equal(formatKosovoDateTime(until), "10 dhjetor 2026 në 23:59");
  const dated = renderEmail(accountSuspendedEmail({ until }));
  assert.equal(dated.subject, "Llogaria jote është pezulluar | Zgjoi");
  assert.match(dated.html, /Llogaria jote është pezulluar deri më 10 dhjetor 2026 në 23:59\./);
  assert.match(dated.text, /Llogaria jote është pezulluar deri më 10 dhjetor 2026 në 23:59\./);
  assert.doesNotMatch(dated.html, /<a href="https:\/\/zgjoi\.com[^"]*"[^>]*>Hyr/);
  assert.doesNotMatch(dated.html, /cta|Rivendos|Konfirmo|Hyr në llogari/);
  assert.match(dated.html, /mailto:info@zgjoi\.com/);
  assert.doesNotMatch(dated.html, /Arsyeja:/);

  const permanent = renderEmail(accountSuspendedEmail({ until: null }));
  assert.match(permanent.html, /deri në njoftim të mëtejshëm/);
  assert.doesNotMatch(permanent.html, /deri më /);
  assert.match(permanent.text, /deri në njoftim të mëtejshëm/);
});

test("the suspension reason is optional and is escaped in HTML", () => {
  const sneaky = renderEmail(accountSuspendedEmail({
    until: null,
    reason: '<img src=x onerror="alert(1)"> & contact ev@il',
  }));
  assert.match(sneaky.html, /Arsyeja: /);
  assert.ok(sneaky.html.includes(escapeHtml('<img src=x onerror="alert(1)"> & contact ev@il')));
  assert.ok(!sneaky.html.includes('<img src=x'));
  assert.ok(sneaky.html.includes('onerror=&quot;alert(1)&quot;'));
  assert.ok(!sneaky.html.includes('onerror="'));
  assert.match(sneaky.text, /Arsyeja: <img src=x onerror="alert\(1\)"> & contact ev@il/);
  const blank = renderEmail(accountSuspendedEmail({ until: null, reason: "   " }));
  assert.doesNotMatch(blank.html, /Arsyeja:/);
});
