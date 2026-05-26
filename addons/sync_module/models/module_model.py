from odoo import models, fields


class SyncModule(models.Model):
    _name = 'sync.module'
    _description = 'Modulo de taller SyncLab'

    name = fields.Char(string='Nombre', required=True)
    descripcion = fields.Text(string='Descripcion')
    class_id = fields.Many2one('sync.class', string='Clase', required=True, ondelete='cascade')
   
