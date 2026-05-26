from odoo import fields, models


class CommunityPost(models.Model):
    _name = "community.post"
    _description = "Post de comunidad IPOPSA"
    _order = "create_date desc"

    autor_id = fields.Many2one("res.users", string="Autor", required=True, ondelete="cascade")
    texto = fields.Text(string="Texto", required=True)
    likes = fields.Integer(string="Likes", default=0)
    like_user_ids = fields.Many2many("res.users", "community_post_like_rel", "post_id", "user_id", string="Likes de usuarios")
    comment_ids = fields.One2many("community.comment", "post_id", string="Comentarios")
    eliminado = fields.Boolean(default=False)
    razon_eliminacion = fields.Text(string="Razón de eliminación")


class CommunityComment(models.Model):
    _name = "community.comment"
    _description = "Comentario de comunidad IPOPSA"
    _order = "create_date asc"

    post_id = fields.Many2one("community.post", string="Post", required=True, ondelete="cascade")
    autor_id = fields.Many2one("res.users", string="Autor", required=True, ondelete="cascade")
    texto = fields.Text(string="Texto", required=True)
    eliminado = fields.Boolean(default=False)
    razon_eliminacion = fields.Text(string="Razón de eliminación")