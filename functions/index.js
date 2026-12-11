const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");

initializeApp();
const db = getFirestore();
const gmailUser = defineSecret("GMAIL_USER");
const gmailAppPassword = defineSecret("GMAIL_APP_PASSWORD");

function mailer() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user: gmailUser.value(), pass: gmailAppPassword.value() }
  });
}
function safe(value) {
  return String(value || "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
async function sendOnce(uid, type, email, subject, html) {
  const ref = db.collection("emailEvents").doc(uid + "_" + type);
  const existing = await ref.get();
  if (existing.exists) return { sent: false, alreadySent: true };
  await mailer().sendMail({
    from: '"Fit Assistant" <' + gmailUser.value() + '>',
    to: email,
    subject,
    html
  });
  await ref.set({ uid, type, email, sentAt: FieldValue.serverTimestamp() });
  return { sent: true };
}

exports.sendWelcomeEmail = onCall(
  { region: "southamerica-east1", secrets: [gmailUser, gmailAppPassword] },
  async request => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Faça login.");
    if (request.auth.token.email_verified !== true) {
      throw new HttpsError("failed-precondition", "O e-mail ainda não foi verificado.");
    }
    const email = request.auth.token.email;
    if (!email) throw new HttpsError("failed-precondition", "Conta sem e-mail.");
    try {
      return await sendOnce(
        request.auth.uid, "welcome", email,
        "Bem-vindo ao Fit Assistant!",
        '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#243b32">' +
        '<h2>Bem-vindo ao Fit Assistant!</h2><p>Seu cadastro foi concluído e seu e-mail foi verificado com sucesso.</p>' +
        '<p>Agora você pode acompanhar sua alimentação, hidratação, treinos e progresso.</p>' +
        '<p>Bom uso!<br><b>Equipe Fit Assistant</b></p></div>'
      );
    } catch (error) {
      console.error("Falha ao enviar boas-vindas", error);
      throw new HttpsError("internal", "Não foi possível enviar o e-mail de boas-vindas.");
    }
  }
);

exports.sendAccountDeletedEmail = onCall(
  { region: "southamerica-east1", secrets: [gmailUser, gmailAppPassword] },
  async request => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Faça login.");
    if (request.auth.token.email_verified !== true) {
      throw new HttpsError("failed-precondition", "O e-mail ainda não foi verificado.");
    }
    const email = request.auth.token.email;
    if (!email) throw new HttpsError("failed-precondition", "Conta sem e-mail.");
    try {
      return await sendOnce(
        request.auth.uid, "account_deleted", email,
        "Sua conta Fit Assistant foi excluída",
        '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#243b32">' +
        '<h2>Conta excluída</h2><p>Recebemos e concluímos a solicitação de exclusão da sua conta Fit Assistant.</p>' +
        '<p>Se você não reconhece esta solicitação, entre em contato com o suporte.</p>' +
        '<p><b>Equipe Fit Assistant</b></p></div>'
      );
    } catch (error) {
      console.error("Falha ao enviar aviso de exclusão", error);
      throw new HttpsError("internal", "Não foi possível enviar o aviso. A conta não será excluída.");
    }
  }
);
