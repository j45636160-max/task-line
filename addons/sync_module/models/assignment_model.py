from odoo import models, fields


class SyncAssignment(models.Model):
    _name = 'sync.assignment'
    _description = 'Trabajo SyncLab'

    name = fields.Char(string='Nombre', required=True)
    descripcion = fields.Text(string='Descripcion')
    comentarios = fields.Text(string='Comentarios')
    class_id = fields.Many2one('sync.class', string='Clase', required=True, ondelete='cascade')
    module_id = fields.Many2one('sync.module', string='Modulo', ondelete='set null')
    attachment_ids = fields.Many2many('ir.attachment', string='Adjuntos')
