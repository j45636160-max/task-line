import { useEffect, useState, useCallback, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  getCommunityPosts,
  createCommunityPost,
  updateCommunityPost as updateCommunityPostApi,
  deleteOwnPost as deleteOwnPostApi,
  togglePostLike,
  getComments,
  createComment,
  updateComment as updateCommentApi,
  deleteOwnComment as deleteOwnCommentApi,
  deletePostModerator,
  deleteCommentModerator,
  getFollowSummary,
  toggleFollowUser,
  createCommunityReport,
} from '../api/odoo'

// --- Utilidades ----------------------------------------------------------------

const timeAgo = (dateStr) => {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'ahora mismo'
  if (m < 60) return `hace ${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.floor(h / 24)
  return `hace ${d} d`
}

const getInitials = (name = '') =>
  name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()

const canModerate = (rol) => rol === 'director' || rol === 'maestro'
const TITLE_MARKER = '[TITLE]'

const encodePostText = (titulo, texto) => {
  const cleanTitle = String(titulo || '').trim()
  const cleanText = String(texto || '').trim()
  if (!cleanTitle) return cleanText
  return `${TITLE_MARKER}${cleanTitle}\n\n${cleanText}`
}

const decodePostText = (rawText) => {
  const raw = String(rawText || '')
  if (!raw.startsWith(TITLE_MARKER)) return { titulo: '', texto: raw }
  const rest = raw.slice(TITLE_MARKER.length)
  const chunks = rest.split('\n\n')
  const titulo = String(chunks[0] || '').trim()
  const texto = String(chunks.slice(1).join('\n\n') || '').trim()
  return { titulo, texto }
}

const normalizeForSearch = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const buildKeywords = (value) =>
  normalizeForSearch(value)
    .split(/[^a-z0-9]+/g)
    .map((word) => word.trim())
    .filter(Boolean)

// --- Avatar --------------------------------------------------------------------

function Avatar({ name = '', src = '', size = 40 }) {
  const colors = ['#1C2B2A', '#1A9D87', '#5CCFB8', '#5CCFB8', '#1C2B2A']
  const color = colors[name.charCodeAt(0) % colors.length] || '#1C2B2A'
  return src ? (
    <img
      src={src}
      alt={name}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
    />
  ) : (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        color: '#FAFEFE',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: size * 0.36,
        flexShrink: 0,
        letterSpacing: '-0.5px',
      }}
    >
      {getInitials(name)}
    </div>
  )
}

// --- Modal eliminación ---------------------------------------------------------

function DeleteModal({ onConfirm, onCancel, tipo = 'publicación' }) {
  const [razon, setRazon] = useState('')
  const [enviando, setEnviando] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  const handleConfirm = async () => {
    if (!razon.trim()) return
    setEnviando(true)
    try { await onConfirm(razon.trim()) } finally { setEnviando(false) }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={onCancel}
    >
      <div
        className="bg-white rounded-2xl w-full"
        style={{ maxWidth: 420, padding: '28px 28px 24px', boxShadow: '0 24px 60px rgba(0,0,0,0.18)', border: '1px solid #E4F6F3' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 mb-1.5">
          <span style={{ fontSize: 20 }}>???</span>
          <h3 className="m-0 text-base font-bold text-slate-900">Eliminar {tipo}</h3>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          El autor recibirá una notificación con la razón. Esta acción no se puede deshacer.
        </p>
        <textarea
          ref={inputRef}
          rows={3}
          value={razon}
          onChange={(e) => setRazon(e.target.value)}
          placeholder="Escribe la razón de eliminación..."
          className="w-full border rounded-lg p-2.5 text-sm text-slate-800 resize-none outline-none font-sans"
          style={{ borderColor: '#A8E4D8', boxSizing: 'border-box', transition: 'border-color 0.15s' }}
          onFocus={(e) => { e.target.style.borderColor = '#1C2B2A' }}
          onBlur={(e) => { e.target.style.borderColor = '#A8E4D8' }}
        />
        <div className="flex gap-2 mt-3.5 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border text-slate-500 text-sm font-semibold bg-white"
            style={{ borderColor: '#E4F6F3' }}
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={!razon.trim() || enviando}
            className="px-4 py-2 rounded-lg border-none text-white text-sm font-semibold"
            style={{
              background: razon.trim() && !enviando ? '#C8930A' : '#F5DFA0',
              cursor: razon.trim() && !enviando ? 'pointer' : 'not-allowed',
              transition: 'background 0.15s',
            }}
          >
            {enviando ? 'Eliminando...' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}

function ActionMenu({ options = [] }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const handleOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [open])

  if (!options.length) return null

  const handleOptionClick = async (action) => {
    setOpen(false)
    await action?.()
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="border-none bg-transparent cursor-pointer px-1 py-0 text-slate-500 text-lg leading-none"
        title="Opciones"
      >
        ?
      </button>
      {open && (
        <div
          className="absolute right-0 mt-1 min-w-[170px] rounded-xl border bg-white shadow-[0_18px_35px_-20px_rgba(15,23,42,.45)] z-20 py-1 backdrop-blur"
          style={{ borderColor: '#E4F6F3' }}
        >
          {options.map((option) => (
            <button
              key={option.label}
              onClick={() => handleOptionClick(option.onClick)}
              className="w-full text-left px-3 py-2 text-sm border-none bg-transparent cursor-pointer transition-colors hover:bg-[#ecfdf8]"
              style={{ color: option.tone === 'danger' ? '#C8930A' : '#3D5250' }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// --- Sección de comentarios ----------------------------------------------------

function CommentsSection({ postId, usuario, onCommentAdded, onCommentDeleted }) {
  const [comments, setComments] = useState([])
  const [cargando, setCargando] = useState(true)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [editingCommentId, setEditingCommentId] = useState(null)
  const [editingText, setEditingText] = useState('')
  const [updatingComment, setUpdatingComment] = useState(false)
  const [replyTarget, setReplyTarget] = useState(null)

  useEffect(() => {
    let ignore = false
    const load = async () => {
      setCargando(true)
      try {
        const data = await getComments(postId)
        if (!ignore) setComments(data)
      } finally {
        if (!ignore) setCargando(false)
      }
    }
    load()
    return () => { ignore = true }
  }, [postId])

  const normalizeCommentId = (value) => {
    const parsed = Number.parseInt(value, 10)
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null
  }

  const commentsById = comments.reduce((acc, comment) => {
    const id = normalizeCommentId(comment.id)
    if (id) acc[id] = comment
    return acc
  }, {})

  const knownCommentIds = new Set(Object.keys(commentsById).map((id) => Number(id)))

  const commentsByParent = comments.reduce((acc, comment) => {
    const parentIdCandidate = normalizeCommentId(comment.parent_comment_id)
    const parentId = parentIdCandidate && knownCommentIds.has(parentIdCandidate) ? parentIdCandidate : 0
    if (!acc[parentId]) acc[parentId] = []
    acc[parentId].push(comment)
    return acc
  }, {})

  Object.values(commentsByParent).forEach((list) => {
    list.sort((a, b) => new Date(a.create_date).getTime() - new Date(b.create_date).getTime())
  })

  const handleSubmit = async () => {
    if (!texto.trim() || enviando || !usuario) return
    setEnviando(true)
    try {
      const comment = await createComment(
        postId,
        usuario.id,
        texto.trim(),
        usuario.nombre,
        usuario.fotoUrl,
        replyTarget?.id || null
      )
      setComments((prev) => [...prev, comment])
      onCommentAdded?.(comment)
      setTexto('')
      setReplyTarget(null)
    } finally {
      setEnviando(false)
    }
  }

  const handleDeleteComment = async (razon) => {
    await deleteCommentModerator(deleteTarget.id, razon)
    setComments((prev) => prev.filter((c) => c.id !== deleteTarget.id))
    onCommentDeleted?.(deleteTarget.id)
    if (Number(replyTarget?.id) === Number(deleteTarget.id)) {
      setReplyTarget(null)
    }
    setDeleteTarget(null)
  }

  const handleDeleteOwnComment = async (commentId) => {
    if (!usuario?.id) return
    await deleteOwnCommentApi(postId, commentId, usuario.id)
    setComments((prev) => prev.filter((c) => c.id !== commentId))
    onCommentDeleted?.(commentId)
    if (Number(replyTarget?.id) === Number(commentId)) {
      setReplyTarget(null)
    }
  }

  const handleStartEdit = (comment) => {
    setEditingCommentId(comment.id)
    setEditingText(comment.texto || '')
  }

  const handleCancelEdit = () => {
    setEditingCommentId(null)
    setEditingText('')
  }

  const handleSaveEdit = async () => {
    if (!usuario?.id || !editingCommentId || !editingText.trim() || updatingComment) return
    setUpdatingComment(true)
    try {
      const updated = await updateCommentApi(postId, editingCommentId, usuario.id, editingText.trim())
      setComments((prev) => prev.map((c) => (c.id === editingCommentId ? { ...c, ...updated } : c)))
      handleCancelEdit()
    } finally {
      setUpdatingComment(false)
    }
  }

  const isOwnComment = (comment) => Number(usuario?.id) === Number(comment?.autor_id)

  const renderComment = (comment, depth = 0) => {
    const nestedComments = commentsByParent[normalizeCommentId(comment.id) || 0] || []
    const parentCommentId = normalizeCommentId(comment.parent_comment_id)
    const parentComment = parentCommentId ? commentsById[parentCommentId] : null
    const marginLeft = Math.min(depth, 5) * 22

    return (
      <div key={comment.id} style={{ marginLeft }}>
        <div className="flex gap-2.5 items-start">
          <Avatar name={comment.autor_name} src={comment.autor_avatar_url} size={30} />
          <div className="flex-1">
            <div className="flex items-center gap-1.5 justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800">{comment.autor_name}</span>
                <span className="text-xs text-slate-400">{timeAgo(comment.create_date)}</span>
              </div>
              <ActionMenu
                options={[
                  ...(isOwnComment(comment)
                    ? [{ label: 'Editar', onClick: () => handleStartEdit(comment) }]
                    : []),
                  ...((isOwnComment(comment) || canModerate(usuario?.rol))
                    ? [{
                        label: 'Eliminar',
                        tone: 'danger',
                        onClick: () => {
                          if (isOwnComment(comment)) {
                            if (window.confirm('¿Eliminar este comentario?')) {
                              handleDeleteOwnComment(comment.id)
                            }
                            return
                          }
                          setDeleteTarget({ id: comment.id, tipo: 'comentario' })
                        },
                      }]
                    : []),
                ]}
              />
            </div>

            {parentComment && (
              <div className="mt-0.5 mb-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                <IconReplySmall />
                <span>Respuesta a {parentComment.autor_name}</span>
              </div>
            )}

            {editingCommentId === comment.id ? (
              <div className="mt-1 flex flex-col gap-1.5">
                <input
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  className="border rounded-md px-2 py-1 text-sm text-slate-700"
                  style={{ borderColor: '#A8E4D8' }}
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveEdit}
                    disabled={!editingText.trim() || updatingComment}
                    className="border-none rounded-md px-2.5 py-1 text-xs font-semibold text-white"
                    style={{ background: !editingText.trim() || updatingComment ? '#8FADA9' : '#1C2B2A' }}
                  >
                    {updatingComment ? 'Guardando...' : 'Guardar'}
                  </button>
                  <button
                    onClick={handleCancelEdit}
                    disabled={updatingComment}
                    className="rounded-md px-2.5 py-1 text-xs font-semibold border"
                    style={{ borderColor: '#A8E4D8', background: '#FAFEFE', color: '#3D5250' }}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-0.5 mb-0 text-sm text-slate-600 leading-relaxed">{comment.texto}</p>
                {usuario && (
                  <button
                    onClick={() => setReplyTarget({ id: comment.id, autor_name: comment.autor_name })}
                    className="mt-1 flex items-center gap-1 border-none bg-transparent p-0 text-[11px] font-semibold cursor-pointer"
                    style={{ color: '#8FADA9' }}
                    title={`Responder a ${comment.autor_name}`}
                  >
                    <IconReplySmall />
                    Responder
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {nestedComments.length > 0 && (
          <div className="mt-2 flex flex-col gap-2.5">
            {nestedComments.map((nestedComment) => renderComment(nestedComment, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  const rootComments = commentsByParent[0] || []

  return (
    <div className="mt-3.5 border-t border-slate-100 pt-3.5">
      {cargando ? (
        <p className="text-xs text-slate-400 m-0">Cargando comentarios...</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {rootComments.map((comment) => renderComment(comment))}
        </div>
      )}

      {usuario && (
        <div className="flex gap-2 mt-3 items-end">
          <Avatar name={usuario.nombre} src={usuario.fotoUrl} size={30} />
          <div className="flex-1">
            {replyTarget && (
              <div
                className="mb-1.5 flex items-center justify-between rounded-md px-2.5 py-1.5 text-[11px]"
                style={{ background: '#F0F8F7', color: '#3D5250' }}
              >
                <span className="flex items-center gap-1">
                  <IconReplySmall />
                  Respondiendo a {replyTarget.autor_name}
                </span>
                <button
                  onClick={() => setReplyTarget(null)}
                  className="border-none bg-transparent p-0 text-[11px] font-semibold cursor-pointer"
                  style={{ color: '#8FADA9' }}
                >
                  Cancelar
                </button>
              </div>
            )}
            <div className="flex gap-1.5">
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit() } }}
              placeholder={replyTarget ? `Responder a ${replyTarget.autor_name}...` : 'Escribe un comentario...'}
              className="flex-1 border rounded-full py-1.5 px-3.5 text-sm outline-none font-sans text-slate-800"
              style={{ borderColor: '#E4F6F3', background: '#FAFEFE', transition: 'border-color 0.15s' }}
              onFocus={(e) => { e.target.style.borderColor = '#1C2B2A' }}
              onBlur={(e) => { e.target.style.borderColor = '#E4F6F3' }}
            />
            <button
              onClick={handleSubmit}
              disabled={!texto.trim() || enviando}
              className="py-1.5 px-3.5 rounded-full border-none text-white text-xs font-semibold whitespace-nowrap"
              style={{
                background: texto.trim() && !enviando ? '#1C2B2A' : '#A8E4D8',
                cursor: texto.trim() && !enviando ? 'pointer' : 'not-allowed',
                transition: 'background 0.15s',
              }}
            >
              {enviando ? '...' : 'Enviar'}
            </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <DeleteModal
          tipo="comentario"
          onConfirm={handleDeleteComment}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}

// --- Post card -----------------------------------------------------------------

function PostCard({ post, usuario, onDelete, onPostUpdated, isFollowingAuthor = false, onToggleFollow, domId = '' }) {
  const parsedContent = decodePostText(post.texto)
  const [likes, setLikes] = useState(post.likes || 0)
  const [liked, setLiked] = useState((post.like_user_ids || []).includes(usuario?.id))
  const [showComments, setShowComments] = useState(false)
  const [commentCount, setCommentCount] = useState(post.comment_count || 0)
  const [deleteModal, setDeleteModal] = useState(false)
  const [reportModal, setReportModal] = useState(false)
  const [reportReason, setReportReason] = useState('Spam')
  const [reportDescription, setReportDescription] = useState('')
  const [likingInProgress, setLikingInProgress] = useState(false)
  const [editingPost, setEditingPost] = useState(false)
  const [editingPostTitle, setEditingPostTitle] = useState(parsedContent.titulo || '')
  const [editingPostText, setEditingPostText] = useState(parsedContent.texto || '')
  const [updatingPost, setUpdatingPost] = useState(false)

  useEffect(() => {
    const parsed = decodePostText(post.texto)
    setEditingPostTitle(parsed.titulo || '')
    setEditingPostText(parsed.texto || '')
  }, [post.texto])

  const handleLike = async () => {
    if (!usuario || likingInProgress) return
    setLikingInProgress(true)
    const newLiked = !liked
    setLiked(newLiked)
    setLikes((prev) => newLiked ? prev + 1 : Math.max(0, prev - 1))
    try {
      const result = await togglePostLike(post.id, usuario.id)
      setLikes(result.likes)
      setLiked(result.liked)
    } catch {
      setLiked(!newLiked)
      setLikes((prev) => newLiked ? Math.max(0, prev - 1) : prev + 1)
    } finally {
      setLikingInProgress(false)
    }
  }

  const handleDeletePost = async (razon) => {
    await deletePostModerator(post.id, razon)
    setDeleteModal(false)
    onDelete(post.id)
  }

  const handleDeleteOwnPost = async () => {
    if (!usuario?.id) return
    await deleteOwnPostApi(post.id, usuario.id)
    onDelete(post.id)
  }

  const handleStartPostEdit = () => {
    const parsed = decodePostText(post.texto)
    setEditingPostTitle(parsed.titulo || '')
    setEditingPostText(parsed.texto || '')
    setEditingPost(true)
  }

  const handleCancelPostEdit = () => {
    setEditingPost(false)
    const parsed = decodePostText(post.texto)
    setEditingPostTitle(parsed.titulo || '')
    setEditingPostText(parsed.texto || '')
  }

  const handleSavePostEdit = async () => {
    if (!usuario?.id || !editingPostText.trim() || updatingPost) return
    setUpdatingPost(true)
    try {
      const payloadText = encodePostText(editingPostTitle, editingPostText)
      const updated = await updateCommunityPostApi(post.id, usuario.id, payloadText)
      onPostUpdated?.(updated)
      setEditingPost(false)
    } finally {
      setUpdatingPost(false)
    }
  }

  const isOwnPost = Number(usuario?.id) === Number(post.autor_id)

  return (
    <div id={domId || undefined} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Avatar name={post.autor_name} src={post.autor_avatar_url} size={40} />
          <div>
            <div className="flex items-center gap-2">
              <div className="text-sm font-semibold text-slate-800">{post.autor_name}</div>
              {usuario && !isOwnPost && (
                <button
                  onClick={() => onToggleFollow?.(post.autor_id)}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full border"
                  style={{
                    borderColor: isFollowingAuthor ? '#A8E4D8' : '#CBD5E1',
                    background: isFollowingAuthor ? '#ECFEF8' : '#fff',
                    color: isFollowingAuthor ? '#0F766E' : '#334155',
                  }}
                >
                  {isFollowingAuthor ? 'Siguiendo' : 'Seguir'}
                </button>
              )}
            </div>
            <div className="text-xs text-slate-400">{timeAgo(post.create_date)}</div>
          </div>
        </div>
        <ActionMenu
          options={[
            ...(isOwnPost ? [{ label: 'Editar', onClick: handleStartPostEdit }] : []),
            ...(isOwnPost
              ? [{
                  label: 'Eliminar',
                  tone: 'danger',
                  onClick: () => {
                    if (window.confirm('¿Eliminar esta publicación?')) {
                      handleDeleteOwnPost()
                    }
                  },
                }]
              : []),
            ...(!isOwnPost && canModerate(usuario?.rol)
              ? [{ label: 'Eliminar', tone: 'danger', onClick: () => setDeleteModal(true) }]
              : []),
            ...(!isOwnPost
              ? [{ label: 'Reportar', tone: 'danger', onClick: () => setReportModal(true) }]
              : []),
          ]}
        />
      </div>

      {/* Texto */}
      {editingPost ? (
        <div className="mt-3 flex flex-col gap-2">
          <input
            value={editingPostTitle}
            onChange={(e) => setEditingPostTitle(e.target.value)}
            placeholder="Titulo (opcional)"
            className="w-full border rounded-lg p-2 text-sm text-slate-700"
            style={{ borderColor: '#A8E4D8' }}
          />
          <textarea
            rows={3}
            value={editingPostText}
            onChange={(e) => setEditingPostText(e.target.value)}
            className="w-full border rounded-lg p-2 text-sm text-slate-700 resize-none"
            style={{ borderColor: '#A8E4D8' }}
          />
          <div className="flex gap-2">
            <button
              onClick={handleSavePostEdit}
              disabled={!editingPostText.trim() || updatingPost}
              className="border-none rounded-md px-3 py-1.5 text-xs font-semibold text-white"
              style={{ background: !editingPostText.trim() || updatingPost ? '#8FADA9' : '#1C2B2A' }}
            >
              {updatingPost ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              onClick={handleCancelPostEdit}
              disabled={updatingPost}
              className="rounded-md px-3 py-1.5 text-xs font-semibold border"
              style={{ borderColor: '#A8E4D8', background: '#FAFEFE', color: '#3D5250' }}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          {parsedContent.titulo && (
            <h3 className="m-0 mb-1 text-base font-semibold text-slate-800">{parsedContent.titulo}</h3>
          )}
          <p className="m-0 text-sm text-slate-700 leading-relaxed">{parsedContent.texto}</p>
        </div>
      )}

      {/* Acciones */}
      <div className="flex items-center gap-6 mt-4 text-slate-400">
        <button
          onClick={handleLike}
          disabled={!usuario}
          className="flex items-center gap-2 text-xs border-none bg-transparent cursor-pointer"
          style={{ color: liked ? '#1A9D87' : undefined }}
        >
          <IconHeart filled={liked} />
          {likes}
        </button>

        <button
          onClick={() => setShowComments((v) => !v)}
          className="flex items-center gap-2 text-xs border-none bg-transparent cursor-pointer text-slate-400"
        >
          <IconChat />
          {commentCount} {commentCount === 1 ? 'comentario' : 'comentarios'}
        </button>
      </div>

      {/* Comentarios */}
      {showComments && (
        <CommentsSection
          postId={post.id}
          usuario={usuario}
          onCommentAdded={() => setCommentCount((n) => n + 1)}
          onCommentDeleted={() => setCommentCount((n) => Math.max(0, n - 1))}
        />
      )}

      {deleteModal && (
        <DeleteModal
          tipo="publicación"
          onConfirm={handleDeletePost}
          onCancel={() => setDeleteModal(false)}
        />
      )}
      {reportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}>
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="text-base font-semibold text-slate-800 mb-3">Reportar publicacion</div>
            <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm mb-2">
              <option>Spam</option>
              <option>Acoso</option>
              <option>Lenguaje ofensivo</option>
              <option>Contenido inapropiado</option>
              <option>Otro</option>
            </select>
            <textarea value={reportDescription} onChange={(e) => setReportDescription(e.target.value)} rows={3} placeholder="Descripcion" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => setReportModal(false)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Cancelar</button>
              <button onClick={submitReport} className="rounded-lg bg-[#1C2B2A] px-3 py-2 text-sm font-semibold text-white">Enviar reporte</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// --- Composer ------------------------------------------------------------------

function PostComposer({ usuario, onPosted }) {
  const [titulo, setTitulo] = useState('')
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const handlePost = async () => {
    if (!texto.trim() || enviando) return
    setEnviando(true)
    setError('')
    try {
      const payloadText = encodePostText(titulo, texto)
      const post = await createCommunityPost(usuario.id, payloadText, usuario.nombre, usuario.fotoUrl)
      onPosted({
        ...post,
        autor_name: post.autor_name || usuario.nombre,
        autor_avatar_url: post.autor_avatar_url || usuario.fotoUrl,
      })
      setTitulo('')
      setTexto('')
    } catch (err) {
      setError(err?.message || 'No se pudo publicar.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex gap-3">
        <Avatar name={usuario.nombre} src={usuario.fotoUrl} size={44} />
        <div className="flex-1">
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Titulo del mensaje (opcional)"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 mb-2 text-sm text-slate-700 focus:outline-none focus:border-[#1A9D87]"
          />
          <textarea
            rows={3}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="¿Qué duda tienes hoy?"
            className="w-full resize-none border-0 bg-transparent text-sm text-slate-700 focus:outline-none"
          />
          {error && (
            <p className="text-xs text-red-500 mt-1">{error}</p>
          )}
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-400">
              <IconImage />
              <IconLink />
              <IconSmile />
              <IconPin />
            </div>
            <button
              onClick={handlePost}
              disabled={!texto.trim() || enviando}
              className="px-4 py-1.5 rounded-lg text-sm font-medium text-white"
              style={{
                background: texto.trim() && !enviando ? '#1C2B2A' : '#A8E4D8',
                cursor: texto.trim() && !enviando ? 'pointer' : 'not-allowed',
                transition: 'background 0.15s',
              }}
            >
              {enviando ? 'Publicando...' : 'Publicar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// --- Community principal -------------------------------------------------------

export default function Community() {
  const { usuario } = useAuth()
  const [posts, setPosts] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('para-ti')
  const [busqueda, setBusqueda] = useState('')
  const [followingUserIds, setFollowingUserIds] = useState([])
  const [topFollowedAccounts, setTopFollowedAccounts] = useState([])

  const loadPosts = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const data = await getCommunityPosts()
      setPosts(data)
    } catch (err) {
      setError(err?.message || 'No se pudieron cargar las publicaciones.')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => { loadPosts() }, [loadPosts])

  const loadFollowSummary = useCallback(async () => {
    try {
      const data = await getFollowSummary(usuario?.id)
      setFollowingUserIds(Array.isArray(data?.followingUserIds) ? data.followingUserIds : [])
      setTopFollowedAccounts(Array.isArray(data?.topAccounts) ? data.topAccounts : [])
    } catch {
      setFollowingUserIds([])
      setTopFollowedAccounts([])
    }
  }, [usuario?.id])

  useEffect(() => { loadFollowSummary() }, [loadFollowSummary])

  const handlePosted = (newPost) => {
    setPosts((prev) => [newPost, ...prev])
  }

  const handleDelete = (postId) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId))
  }

  const handlePostUpdated = (updatedPost) => {
    setPosts((prev) => prev.map((p) => (p.id === updatedPost.id ? { ...p, ...updatedPost } : p)))
  }

  const handleToggleFollow = async (targetUserId) => {
    if (!usuario?.id || !targetUserId) return
    await toggleFollowUser(usuario.id, targetUserId)
    await loadFollowSummary()
  }

  const searchKeywords = buildKeywords(busqueda)
  const filteredPosts = posts.filter((post) => {
    if (searchKeywords.length === 0) return true

    const parsed = decodePostText(post?.texto)
    const searchableText = normalizeForSearch([
      parsed.titulo,
      parsed.texto,
      post?.autor_name,
    ].filter(Boolean).join(' '))

    // Debe cumplir todas las palabras clave para resultados mas precisos.
    return searchKeywords.every((keyword) => searchableText.includes(keyword))
  })

  const displayedPosts = tab === 'siguiendo'
    ? [...filteredPosts].sort((a, b) => (b.likes || 0) - (a.likes || 0))
    : filteredPosts

  const trendingPosts = [...posts]
    .sort((a, b) => (Number(b.likes) || 0) - (Number(a.likes) || 0))
    .slice(0, 3)

  const userDirectory = posts.reduce((acc, post) => {
    const userId = Number.parseInt(post?.autor_id, 10)
    if (!Number.isInteger(userId) || userId <= 0) return acc
    if (!acc[userId]) {
      acc[userId] = {
        userId,
        nombre: post?.autor_name || `Usuario ${userId}`,
        avatar: post?.autor_avatar_url || '',
      }
    }
    return acc
  }, {})

  const mostFollowedAccounts = topFollowedAccounts
    .map((item) => {
      const userId = Number.parseInt(item?.targetUserId, 10)
      if (!Number.isInteger(userId) || userId <= 0) return null
      const profile = userDirectory[userId] || { nombre: `Usuario ${userId}`, avatar: '' }
      return {
        userId,
        nombre: profile.nombre,
        avatar: profile.avatar,
        followers: Number(item?.followers || 0),
      }
    })
    .filter(Boolean)
    .slice(0, 4)

  const handleViewPost = (postId) => {
    setTab('para-ti')
    setTimeout(() => {
      const el = document.getElementById(`community-post-${postId}`)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 0)
  }

  return (
    <div className="px-8 pt-6 pb-8">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-6">

        {/* Columna principal */}
        <div>
          {/* Tabs */}
          <div className="flex items-center gap-6 border-b border-slate-200 pb-2">
            {[
              { key: 'para-ti', label: 'Recientes' },
              { key: 'siguiendo', label: 'Más populares' },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className="text-sm font-semibold relative pb-2 border-none bg-transparent cursor-pointer"
                style={{ color: tab === t.key ? '#1C2B2A' : '#8FADA9' }}
              >
                {t.label}
                {tab === t.key && (
                  <span
                    className="absolute left-0 -bottom-[9px] h-[3px] w-full rounded-full"
                    style={{ background: '#1C2B2A' }}
                  />
                )}
              </button>
            ))}
          </div>

          {/* Composer */}
          <div className="mt-4">
            {usuario ? (
              <PostComposer usuario={usuario} onPosted={handlePosted} />
            ) : (
              <div
                className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center"
              >
                <p className="m-0 text-sm text-slate-500">
                  <a href="/login" className="font-bold" style={{ color: '#1C2B2A' }}>Inicia sesión</a> para publicar en la comunidad
                </p>
              </div>
            )}
          </div>

          {/* Feed */}
          <div className="mt-4 flex flex-col gap-4">
            {cargando ? (
              <>
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-slate-100"
                    style={{ height: 120, animation: 'pulse 1.5s ease-in-out infinite' }}
                  />
                ))}
                <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }`}</style>
              </>
            ) : error ? (
              <div
                className="rounded-xl p-4 text-sm text-center"
                style={{ background: '#F0F8F7', border: '1px solid #F5DFA0', color: '#C8930A' }}
              >
                {error}
                <button
                  onClick={loadPosts}
                  className="ml-3 font-bold bg-transparent border-none cursor-pointer text-sm"
                  style={{ color: '#1C2B2A' }}
                >
                  Reintentar
                </button>
              </div>
            ) : displayedPosts.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <div className="text-4xl mb-3">??</div>
                <p className="m-0 text-sm">No hay publicaciones aún. ¡Sé el primero en publicar!</p>
              </div>
            ) : (
              displayedPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  usuario={usuario}
                  onDelete={handleDelete}
                  onPostUpdated={handlePostUpdated}
                  isFollowingAuthor={followingUserIds.includes(Number(post.autor_id))}
                  onToggleFollow={handleToggleFollow}
                  domId={`community-post-${post.id}`}
                />
              ))
            )}
          </div>
        </div>

        {/* Columna derecha */}
        <div className="hidden xl:flex flex-col gap-4">
          {/* Búsqueda */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <IconSearch />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar en comunidad"
                className="w-full border-0 bg-transparent text-sm text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Tendencias */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm font-semibold text-slate-800 mb-3">Tendencias</div>
            <div className="flex flex-col gap-3">
              {trendingPosts.map((post) => (
                <div key={`trend-${post.id}`} className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0">
                  <div className="flex flex-col">
                    <span className="text-sm font-bold uppercase text-slate-700">
                      {decodePostText(post.texto).titulo || post.autor_name}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      por {post.autor_name}
                    </span>
                    <span className="text-xs text-slate-400">{Number(post.likes || 0)} likes</span>
                  </div>
                  <button
                    onClick={() => handleViewPost(post.id)}
                    className="text-xs font-semibold px-2.5 py-1 rounded-md border border-slate-200 text-slate-600 bg-white hover:bg-slate-50"
                  >
                    Ver
                  </button>
                </div>
              ))}
              {trendingPosts.length === 0 && (
                <span className="text-xs text-slate-400">Aun no hay publicaciones con likes.</span>
              )}
            </div>
          </div>

          {/* Sugerencias */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm font-semibold text-slate-800 mb-3">Cuentas mas seguidas</div>
            <div className="flex flex-col gap-3">
              {mostFollowedAccounts.map((account) => (
                <div key={`followed-${account.userId}`} className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="text-sm text-slate-700">{account.nombre}</span>
                    <span className="text-xs text-slate-400">{account.followers} seguidores</span>
                  </div>
                  {usuario?.id && Number(usuario.id) !== Number(account.userId) && (
                    <button
                      onClick={() => handleToggleFollow(account.userId)}
                      className="text-xs font-medium px-3 py-1 rounded-md border"
                      style={{
                        borderColor: followingUserIds.includes(account.userId) ? '#A8E4D8' : '#CBD5E1',
                        color: followingUserIds.includes(account.userId) ? '#0F766E' : '#475569',
                        background: followingUserIds.includes(account.userId) ? '#ECFEF8' : '#fff',
                      }}
                    >
                      {followingUserIds.includes(account.userId) ? 'Siguiendo' : 'Seguir'}
                    </button>
                  )}
                </div>
              ))}
              {mostFollowedAccounts.length === 0 && (
                <span className="text-xs text-slate-400">Aun no hay cuentas seguidas.</span>
              )}
            </div>
          </div>

          {/* Reglas */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-sm font-semibold text-slate-800 mb-2">Reglas rápidas</div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Comparte dudas con respeto, cita fuentes y evita publicar datos personales.
            </p>
          </div>
        </div>

      </div>
    </div>
  )
}

// --- Iconos --------------------------------------------------------------------

function IconChat() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H9l-4.5 4V5.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

function IconReplySmall() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 6 4 11l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 11h8a7 7 0 0 1 7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconHeart({ filled = false }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? '#1A9D87' : 'none'}>
      <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z" stroke={filled ? '#1A9D87' : 'currentColor'} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

function IconImage() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="5" width="16" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 13l2.5-2.5 4 4 2.5-2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="9" r="1.5" fill="currentColor" />
    </svg>
  )
}

function IconLink() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M10 13a4 4 0 0 1 0-6l2-2a4 4 0 1 1 6 6l-2 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14 11a4 4 0 0 1 0 6l-2 2a4 4 0 1 1-6-6l2-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function IconSmile() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8.5 13.5c1 1.3 2.3 2 3.5 2s2.5-.7 3.5-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="9" cy="10" r="1" fill="currentColor" />
      <circle cx="15" cy="10" r="1" fill="currentColor" />
    </svg>
  )
}

function IconPin() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M12 21s6-6.2 6-10a6 6 0 1 0-12 0c0 3.8 6 10 6 10Z" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="11" r="2" fill="currentColor" />
    </svg>
  )
}

function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.6" />
      <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}


  const submitReport = () => {
    createCommunityReport({
      postId: post.id,
      postTitle: decodePostText(post.texto || '').titulo || post.autor_name,
      postText: decodePostText(post.texto || '').texto || '',
      postAuthorUserId: post.autor_id || null,
      postAuthorName: post.autor_name || '',
      reason: reportReason,
      description: String(reportDescription || '').trim(),
      reporterUserId: usuario?.id || null,
      reporterName: usuario?.nombre || 'Usuario',
    }).finally(() => {
      setReportModal(false)
      setReportDescription('')
      setReportReason('Spam')
    })
  }
