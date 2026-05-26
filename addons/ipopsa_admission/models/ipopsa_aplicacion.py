from odoo import api, fields, models
from odoo.exceptions import ValidationError


class IpopsaAplicacion(models.Model):
    _name = "ipopsa.aplicacion"
    _description = "Aplicacion de estudiante IPOPSA"
    _order = "create_date desc"

    name = fields.Char(string="Nombre", required=True)
    apellido = fields.Char(string="Apellido", required=True)
    edad = fields.Integer(string="Edad", required=True)
    razones = fields.Text(string="Razones", required=True)
    taller_ids = fields.Many2many(
        "ipopsa.taller",
        "ipopsa_aplicacion_taller_rel",
        "aplicacion_id",
        "taller_id",
        string="Talleres",
        required=True,
    )

    @api.constrains("taller_ids")
    def _check_max_talleres(self):
        for record in self:
            if len(record.taller_ids) > 3:
                raise ValidationError("Cada estudiante puede aplicar a un maximo de 3 talleres.")
