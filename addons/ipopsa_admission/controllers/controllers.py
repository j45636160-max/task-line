from odoo import http
from odoo.http import request
import json
import logging

_logger = logging.getLogger(__name__)


class IpopsaAdmissionController(http.Controller):

    @http.route('/ipopsa/talleres', type='http', auth='public', methods=['GET'], cors='*')
    def get_talleres(self, **kwargs):
        talleres = request.env['sync.class'].sudo().search([])
        data = [
            {
                'id': t.id,
                'name': t.name,
                'maestro_name': t.teacher_name or '',
            }
            for t in talleres
        ]
        return request.make_response(
            json.dumps(data),
            headers=[('Content-Type', 'application/json')]
        )

    @http.route('/ipopsa/aplicacion', type='json', auth='public', methods=['POST'], cors='*')
    def submit_aplicacion(self, **kwargs):
        nombre = kwargs.get('nombre', '').strip()
        apellido = kwargs.get('apellido', '').strip()
        edad = kwargs.get('edad')
        razones = kwargs.get('razones', '').strip()
        taller_ids = kwargs.get('taller_ids', []) or []

        parsed_taller_ids = []
        for taller_id in taller_ids:
            try:
                parsed_taller_ids.append(int(taller_id))
            except (TypeError, ValueError):
                return {'error': 'Hay talleres invalidos en la seleccion'}

        parsed_taller_ids = list(set(parsed_taller_ids))

        if not all([nombre, apellido, edad, razones, parsed_taller_ids]):
            return {'error': 'Faltan campos requeridos'}
        if len(parsed_taller_ids) > 3:
            return {'error': 'Solo puedes aplicar a un maximo de 3 talleres'}

        clases = request.env['sync.class'].sudo().browse(parsed_taller_ids).exists()
        if len(clases) != len(parsed_taller_ids):
            return {'error': 'Talleres no encontrados'}

        taller_model = request.env['ipopsa.taller'].sudo()
        user_model = request.env['res.users'].sudo()
        admin_user = request.env.ref('base.user_admin').sudo()
        talleres = request.env['ipopsa.taller'].sudo().browse()

        for clase in clases:
            maestro = False
            if clase.teacher_name:
                maestro = user_model.search([('name', '=', clase.teacher_name)], limit=1)
            if not maestro:
                maestro = admin_user

            taller = taller_model.search([
                ('name', '=', clase.name),
                ('maestro_id', '=', maestro.id),
            ], limit=1)
            if not taller:
                taller = taller_model.create({
                    'name': clase.name,
                    'maestro_id': maestro.id,
                    'active': True,
                })
            talleres |= taller

        aplicacion = request.env['ipopsa.aplicacion'].sudo().create({
            'name': nombre,
            'apellido': apellido,
            'edad': int(edad),
            'razones': razones,
            'taller_ids': [(6, 0, talleres.ids)],
        })

        try:
            mail_model = request.env['mail.mail'].sudo()
        except KeyError:
            mail_model = False

        if mail_model:
            for taller in talleres:
                maestro = taller.maestro_id
                if not (maestro and maestro.email):
                    continue
                try:
                    mail_model.create({
                        'subject': f'Nueva solicitud para {taller.name}',
                        'body_html': f'''
                            <p>Hola {maestro.name},</p>
                            <p>El estudiante <b>{nombre} {apellido}</b> ha aplicado al taller <b>{taller.name}</b>.</p>
                            <p><b>Edad:</b> {edad}<br/>
                            <b>Razones:</b> {razones}</p>
                        ''',
                        'email_to': maestro.email,
                    }).send()
                except Exception as mail_error:
                    _logger.warning("No se pudo enviar correo de solicitud para taller %s: %s", taller.id, mail_error)

        return {'id': aplicacion.id}
