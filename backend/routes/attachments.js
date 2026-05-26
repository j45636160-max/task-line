const express = require('express')
const router = express.Router()
const { getAttachment } = require('../services/odoo')

router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10)
    const attachment = await getAttachment(id)
    const buffer = Buffer.from(attachment.datas || '', 'base64')
    res.setHeader('Content-Type', attachment.mimetype || 'application/octet-stream')
    res.setHeader('Content-Disposition', `inline; filename="${attachment.name || 'archivo'}"`)
    res.send(buffer)
  } catch (err) {
    res.status(404).json({ ok: false, message: err.message })
  }
})

module.exports = router
