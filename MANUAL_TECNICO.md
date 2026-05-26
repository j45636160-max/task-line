# Manual Técnico

## Introducción
Este manual describe la arquitectura técnica del proyecto Task Line, su configuración, las APIs internas y el flujo de datos entre frontend, backend y Odoo.

## Arquitectura del sistema
- Frontend: aplicación React creada con Vite.
- Backend: servidor Express en Node.js.
- Base de datos y servicios de negocio: Odoo mediante llamadas HTTP desde `backend/services/odoo.js`.
- Comunicación entre frontend y backend: REST API JSON.

## Componentes principales
### Frontend
- `frontend/src/App.jsx` - rutas y protección con roles.
- `frontend/src/api/odoo.js` - cliente de API para llamadas REST.
- `frontend/src/context/AuthContext.jsx` - autenticación y estado de usuario.
- `frontend/src/pages/` - vistas de usuario.
- `frontend/src/components/Sidebar.jsx` - navegación lateral.

### Backend
- `backend/index.js` - servidor Express principal y configuración CORS.
- `backend/routes/` - módulos de ruta que exponen los endpoints.
- `backend/services/odoo.js` - capa de servicios que habla con Odoo y SMTP.
- `backend/services/emailTemplates.js` - plantillas HTML para correos.
- `backend/data/` - datos de ejemplo, como reportes de comunidad.

### Odoo
- `addons/ipopsa_admission/` - módulo Odoo de admisión.
- `addons/sync_module/` - módulo Odoo de sincronización de clases y asignaciones.

## Configuración del entorno
### Variables de entorno backend
- `PORT` - puerto del backend (3001 por defecto).
- `ODOO_URL` - URL de Odoo.
- `ODOO_DB` - base de datos de Odoo.
- `ODOO_ADMIN_LOGIN` - usuario administrador de Odoo.
- `ODOO_ADMIN_PASSWORD` - contraseña de Odoo.
- `SMTP_HOST` - servidor SMTP.
- `SMTP_PORT` - puerto SMTP.
- `SMTP_SECURE` - `true`/`false`.
- `SMTP_USER` - usuario SMTP.
- `SMTP_PASS` - contraseña SMTP.
- `SMTP_FROM` - correo remitente.

### Ejemplo de archivo `backend/.env`
```env
PORT=3001
ODOO_URL=http://localhost:8069
ODOO_DB=sync_lab
ODOO_ADMIN_LOGIN=admin@synclab.local
ODOO_ADMIN_PASSWORD=admin1234
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=synclab.mailer@gmail.com
SMTP_PASS=AppPassword1234
SMTP_FROM="Sync Lab <no-reply@synclab.local>"
```

### Frontend
- `VITE_API_URL` (opcional) - URL base del backend API.

## API del backend
### Rutas principales
- `GET /api/test` - prueba de disponibilidad.
- `POST /api/auth/login` - login de usuario.
- `POST /api/auth/register` - registro.
- `GET /api/auth/teachers` - lista de docentes.
- `GET /api/auth/avatar/:id` - avatar de usuario.
- `PUT /api/auth/avatar/:id` - actualizar avatar.
- `GET /api/classes` - listado de clases.
- `POST /api/classes` - crear clase.
- `PUT /api/classes/:id` - actualizar clase.
- `DELETE /api/classes/:id` - borrar clase.
- `GET /api/modules` - listado de módulos.
- `POST /api/modules` - crear módulo.
- `PUT /api/modules/:id` - actualizar módulo.
- `DELETE /api/modules/:id` - borrar módulo.
- `GET /api/assignments` - listado de tareas.
- `POST /api/assignments` - crear tarea.
- `PUT /api/assignments/:id` - actualizar tarea.
- `DELETE /api/assignments/:id` - borrar tarea.
- `GET /api/attachments/:id` - descarga de archivo adjunto.
- `POST /api/admissions` - envío de admisión.
- `GET /api/admissions/talleres` - listar talleres.
- `GET /api/projects/:projectId/workspace` - datos de proyecto.
- `PUT /api/projects/:projectId/workspace` - actualizar workspace.
- `PUT /api/projects/:projectId/phases` - actualizar fases.
- `PUT /api/projects/:projectId/tasks` - actualizar tareas.
- `POST /api/projects/:projectId/tasks/:taskId/move` - mover tarea Kanban.
- `PUT /api/projects/:projectId/rubric` - actualizar rubrica.
- `PUT /api/projects/:projectId/delivery` - registrar entrega.
- `GET /api/projects/:projectId/delivery/:userId/messages` - mensajes de entrega.
- `POST /api/projects/:projectId/delivery/:userId/messages` - enviar mensaje.

## Flujo de integración API
### Paso a paso
1. El frontend invoca `frontend/src/api/odoo.js`.
2. `requestJson` construye la URL base y realiza la petición.
3. El backend recibe la petición en `backend/index.js`.
4. El router correspondiente procesa la solicitud.
5. El router llama a la función de negocio en `backend/services/odoo.js`.
6. El servicio usa Odoo o archivos JSON locales para devolver datos.
7. El backend responde con `{ ok: true, ... }`.
8. El frontend consume la respuesta y actualiza la interfaz.

## Manejo de errores
- El frontend detecta backend no disponible y muestra mensajes claros.
- El backend usa códigos HTTP adecuados: `400`, `401`, `403`, `500`.
- Los servicios Odoo lanzan errores que se devuelven como mensajes JSON.

## Despliegue
1. `cd backend && npm install`
2. `cd frontend && npm install`
3. Configurar `backend/.env`
4. Iniciar backend y frontend.
5. Verificar endpoints y rutas.

## Recomendaciones de mantenimiento
- Mantener actualizadas las dependencias de `frontend/package.json` y `backend/package.json`.
- Revisar la sincronización de módulos Odoo si cambia la versión de Odoo.
- Centralizar constantes y códigos de rol en el backend y frontend para evitar desajustes.
- Versionar el archivo `.env.example` si se desea compartir la configuración sin credenciales.
