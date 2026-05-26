from odoo import fields, models


class IpopsaTaller(models.Model):
    _name = "ipopsa.taller"
    _description = "Taller IPOPSA"
    _order = "name asc"

    name = fields.Char(string="Nombre", required=True)
    maestro_id = fields.Many2one(
        "res.users",
        string="Maestro responsable",
        required=True,
        ondelete="restrict",
    )
    active = fields.Boolean(string="Activo", default=True)
