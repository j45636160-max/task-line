{
  'name': 'Sync Module',
  'version': '1.0.0',
  'summary': 'Modulo personalizado para SyncLab',
  'description': 'Modulo base para manejar clases desde Odoo.',
  'author': 'SyncLab',
  'license': 'LGPL-3',
  'category': 'Education',
  'depends': ['base'],
  'data': [
    'security/ir.model.access.csv',
    'views/sync_class_views.xml',
    'views/sync_module_views.xml',
    'views/sync_assignment_views.xml',
  ],
  'installable': True,
  'application': True,
}
