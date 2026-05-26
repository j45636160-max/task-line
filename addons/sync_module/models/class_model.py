from odoo import models, fields

class SyncClass(models.Model):
    _name = 'sync.class'
    _description = 'Clase SyncLab'

    name = fields.Char(string='Nombre', required=True)
    teacher_name = fields.Char(string='Docente')
    periodo = fields.Char(string='Periodo')
    imagen_url = fields.Char(string='Imagen URL')
    descripcion = fields.Text(string='Descripcion')
    theme_color = fields.Char(string='Color tematico', default='#D4A017')
    module_ids = fields.One2many('sync.module', 'class_id', string='Modulos')
    assignment_ids = fields.One2many('sync.assignment', 'class_id', string='Trabajos')
