const buildBaseEmail = (contentHtml) => `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Task Line</title>
</head>
<body style="margin:0;padding:0;background-color:#0f1923;font-family:Georgia,serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0f1923;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
          <tr>
            <td style="background:linear-gradient(135deg,#1A2332 0%,#0f2030 100%);border-radius:12px 12px 0 0;padding:36px 40px 28px;border-bottom:2px solid #1A9D87;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-family:Georgia,serif;font-size:28px;font-weight:700;color:#CBD5E1;">Task</span>
                    <span style="font-family:Georgia,serif;font-size:28px;font-weight:700;color:#1A9D87;"> Line</span>
                    <br/>
                    <span style="font-family:'Courier New',monospace;font-size:9px;letter-spacing:3px;color:#64748b;text-transform:uppercase;">TECHNICAL PROJECT PLATFORM</span>
                  </td>
                  <td align="right" valign="middle">
                    <div style="width:44px;height:44px;background:linear-gradient(135deg,#1A9D87,#0d6b5a);border-radius:10px;display:inline-block;text-align:center;line-height:44px;">
                      <span style="color:#fff;font-size:22px;font-weight:bold;font-family:Georgia,serif;">T</span>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background:#1A2332;padding:0;">${contentHtml}</td>
          </tr>
          <tr>
            <td style="background:#111c29;border-radius:0 0 12px 12px;padding:24px 40px;border-top:1px solid #1e2d3d;">
              <p style="margin:0;font-family:'Courier New',monospace;font-size:10px;color:#3d5066;letter-spacing:1.5px;text-transform:uppercase;">© Task Line — Technical Project Platform</p>
              <p style="margin:6px 0 0;font-family:Georgia,serif;font-size:11px;color:#3d5066;">Este es un mensaje automático. Por favor no respondas a este correo.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

const buildTeacherAcceptedEmail = ({ applicantName, reviewerName, accessCode }) => {
  const content = `
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:linear-gradient(135deg,#0d2e26,#0f2a23);padding:32px 40px 24px;border-bottom:1px solid #1e3d30;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:#1A9D87;width:4px;border-radius:2px;">&nbsp;</td>
            <td style="padding-left:16px;">
              <p style="margin:0;font-family:'Courier New',monospace;font-size:10px;letter-spacing:3px;color:#1A9D87;text-transform:uppercase;">SOLICITUD APROBADA</p>
              <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:26px;color:#e2ede9;font-weight:700;line-height:1.2;">¡Bienvenido al equipo,<br/>${applicantName}!</h1>
            </td>
          </tr></table>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 40px 20px;">
          <p style="margin:0;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">
            Tu solicitud para unirte como <strong style="color:#CBD5E1;">docente</strong> en Task Line ha sido
            <strong style="color:#1A9D87;">aprobada</strong> por <strong style="color:#CBD5E1;">${reviewerName}</strong>.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:4px 40px 28px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#1a1a2e,#16213e);border:1px solid #D4A017;border-radius:10px;">
            <tr><td style="padding:16px 32px 6px;text-align:center;">
              <span style="font-family:'Courier New',monospace;font-size:9px;letter-spacing:3px;color:#D4A017;text-transform:uppercase;">TU CÓDIGO DE ACCESO</span>
            </td></tr>
            <tr><td style="padding:10px 32px 8px;text-align:center;">
              <span style="font-family:'Courier New',monospace;font-size:36px;font-weight:700;color:#D4A017;letter-spacing:8px;">${accessCode}</span>
            </td></tr>
            <tr><td style="padding:0 32px 16px;text-align:center;">
              <span style="font-family:Georgia,serif;font-size:12px;color:#64748b;">Úsalo al registrarte como <strong style="color:#94a3b8;">docente</strong></span>
            </td></tr>
            <tr><td style="background:#D4A017;padding:10px 32px;border-radius:0 0 9px 9px;">
              <p style="margin:0;font-family:'Courier New',monospace;font-size:9px;letter-spacing:2px;color:#1a1200;text-transform:uppercase;text-align:center;">⚠ Guarda este código — no podrás recuperarlo después</p>
            </td></tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:0 40px 32px;">
          <p style="margin:0 0 14px;font-family:'Courier New',monospace;font-size:10px;letter-spacing:2px;color:#1A9D87;text-transform:uppercase;">PASOS PARA COMENZAR</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="padding:8px 0;border-bottom:1px solid #1e2d3d;">
              <table cellpadding="0" cellspacing="0"><tr>
                <td style="width:24px;height:24px;background:#1A9D87;border-radius:50%;text-align:center;vertical-align:middle;"><span style="font-family:'Courier New',monospace;font-size:11px;color:#fff;font-weight:700;">1</span></td>
                <td style="padding-left:12px;font-family:Georgia,serif;font-size:13px;color:#94a3b8;">Ve a Task Line y haz clic en <strong style="color:#CBD5E1;">Registrarse</strong></td>
              </tr></table>
            </td></tr>
            <tr><td style="padding:8px 0;border-bottom:1px solid #1e2d3d;">
              <table cellpadding="0" cellspacing="0"><tr>
                <td style="width:24px;height:24px;background:#1A9D87;border-radius:50%;text-align:center;vertical-align:middle;"><span style="font-family:'Courier New',monospace;font-size:11px;color:#fff;font-weight:700;">2</span></td>
                <td style="padding-left:12px;font-family:Georgia,serif;font-size:13px;color:#94a3b8;">Selecciona rol <strong style="color:#CBD5E1;">Docente</strong> e ingresa tu código de acceso</td>
              </tr></table>
            </td></tr>
            <tr><td style="padding:8px 0;">
              <table cellpadding="0" cellspacing="0"><tr>
                <td style="width:24px;height:24px;background:#1A9D87;border-radius:50%;text-align:center;vertical-align:middle;"><span style="font-family:'Courier New',monospace;font-size:11px;color:#fff;font-weight:700;">3</span></td>
                <td style="padding-left:12px;font-family:Georgia,serif;font-size:13px;color:#94a3b8;">Completa tu perfil y empieza a gestionar tus talleres</td>
              </tr></table>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>`
  return buildBaseEmail(content)
}

const buildTeacherRejectedEmail = ({ applicantName, reviewerName }) => {
  const content = `
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:linear-gradient(135deg,#1f1520,#1a1220);padding:32px 40px 24px;border-bottom:1px solid #2d1a1a;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:#7f1d1d;width:4px;border-radius:2px;">&nbsp;</td>
            <td style="padding-left:16px;">
              <p style="margin:0;font-family:'Courier New',monospace;font-size:10px;letter-spacing:3px;color:#f87171;text-transform:uppercase;">SOLICITUD NO APROBADA</p>
              <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:26px;color:#e2d5d5;font-weight:700;">Hola, ${applicantName}</h1>
            </td>
          </tr></table>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 40px;">
          <p style="margin:0 0 16px;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">Agradecemos el tiempo e interés que dedicaste en postularte como <strong style="color:#CBD5E1;">docente</strong> en Task Line.</p>
          <p style="margin:0 0 16px;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">Luego de una revisión por parte de <strong style="color:#CBD5E1;">${reviewerName}</strong>, en esta oportunidad tu solicitud <strong style="color:#f87171;">no ha sido aprobada</strong>.</p>
          <p style="margin:0;font-family:Georgia,serif;font-size:15px;color:#94a3b8;line-height:1.7;">Te invitamos a postularte nuevamente en el futuro cuando haya nuevas oportunidades.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 40px 32px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#1e1a10;border:1px solid #3d3000;border-radius:10px;">
            <tr><td style="padding:20px 24px;">
              <p style="margin:0 0 6px;font-family:'Courier New',monospace;font-size:9px;letter-spacing:2px;color:#D4A017;text-transform:uppercase;">NOTA DE LA DIRECCIÓN</p>
              <p style="margin:0;font-family:Georgia,serif;font-size:13px;color:#78716c;line-height:1.6;font-style:italic;">"Valoramos cada postulación recibida. Si tienes preguntas sobre esta decisión, puedes comunicarte directamente con la dirección académica."</p>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>`
  return buildBaseEmail(content)
}

module.exports = { buildTeacherAcceptedEmail, buildTeacherRejectedEmail }