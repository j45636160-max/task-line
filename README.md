# Sync Lab

## Nombre del Proyecto
Sync Lab - Plataforma de Gestión Académica de Proyectos

## Descripción del Proyecto
Sync Lab es una plataforma web para la gestión académica de proyectos, diseñada para estudiantes, docentes y directores. Integra un frontend React/Vite con un backend Express/Node.js y una capa de servicios que consume datos desde Odoo y almacena información de trabajo colaborativo, entregables, rubricas, seguimiento de fases y evaluaciones.

## Tecnologías Utilizadas
- Frontend: React 19, Vite, React Router, Tailwind CSS
- Backend: Node.js, Express, CORS, dotenv
- Comunicación: Axios/fetch a APIs REST internas
- Integración: Odoo a través de servicios personalizados
- Email: Nodemailer para notificaciones y decisiones de admisión
- Control de estado: fetch + localStorage
- Drag & drop: @hello-pangea/dnd
- Mapas: Leaflet, react-leaflet

## Características del Sistema
- Registro y autenticación de usuarios (estudiantes, docentes, director)
- Dashboard y vistas diferenciadas por rol
- Catálogo de proyectos y creación de nuevos proyectos
- Espacio de trabajo de proyectos con fases, tareas, evidencias, bitácora y comentarios
- Gestión Kanban de tareas y cambios de estado
- Rubricas, calificaciones y retroalimentación por entrega
- Registro de asistencia, cronograma e incidencias
- Comunidad interna con posts, comentarios, likes y reportes
- Galería de recursos y entregables
- Exportación y archivo de historial
- Módulos Odoo para admisiones y sincronización académica

## Requisitos del Sistema
- Windows 10/11 o Linux/macOS compatible
- Node.js 18+ instalado
- npm 10+ instalado
- Git instalado
- Odoo disponible en `http://localhost:8069` y accesible desde el backend
- Opcional: servidor SMTP o credenciales de Gmail para envíos de email

## Instalación del Proyecto
1. Clona el repositorio:
```bash
git clone <repo-url>
cd "Sync Lab"
```
2. Instala dependencias del backend:
```bash
cd backend
npm install
```
3. Instala dependencias del frontend:
```bash
cd ../frontend
npm install
```

> Si tu proyecto usa un paquete raíz adicional, puedes ejecutar `npm install` también en la carpeta raíz.

## Clone de repositorio de GitHub
```bash
git clone https://github.com/<tu-usuario>/<tu-repo>.git
```
Reemplaza `<tu-usuario>` y `<tu-repo>` por la URL real de tu repositorio.

## Configuración
### Backend
Crea un archivo `backend/.env` con los siguientes valores:
```env
PORT=3001
ODOO_URL=http://localhost:8069
ODOO_DB=odoo
ODOO_ADMIN_LOGIN=admin
ODOO_ADMIN_PASSWORD=admin
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=tu-email@gmail.com
SMTP_PASS=tu-password-o-app-password
SMTP_FROM="Sync Lab <tu-email@gmail.com>"
```

### Frontend
El frontend detecta la URL del backend automáticamente. Si deseas forzar un API base distinto, crea `frontend/.env` con:
```env
VITE_API_URL=http://127.0.0.1:3001/api
```

## Paso de ejecución del proyecto paso a paso
1. Inicia el backend:
   - `cd backend`
   - `node index.js`
   - o usar `../run-backend.bat` desde la carpeta raíz.
2. Inicia el frontend:
   - `cd frontend`
   - `npm run dev`
   - o usar `../run-frontend.bat` desde la carpeta raíz.
3. Abre en el navegador:
   - Frontend: `http://localhost:5173` (o la URL que muestre Vite)
   - Verifica backend: `http://localhost:3001/api/test`
4. Registra un usuario o inicia sesión.
5. Navega según tu rol en las secciones del sistema.

## Estructura del Proyecto
- `addons/` - módulos Odoo específicos para admisiones y sincronización
  - `ipopsa_admission/`
  - `sync_module/`
- `backend/`
  - `index.js` - servidor Express principal
  - `routes/` - rutas API REST
  - `services/odoo.js` - integración con Odoo y lógica de negocio
  - `services/emailTemplates.js` - plantillas de correo
  - `data/` - archivos JSON de apoyo
- `frontend/`
  - `src/` - código de aplicación React
  - `src/api/odoo.js` - cliente API que consume el backend
  - `src/pages/` - páginas del sistema
  - `src/components/` - componentes UI reutilizables
- `docker-compose.yml` - orquestación opcional
- `run-backend.bat`, `run-frontend.bat` - arrancadores de Windows

## Uso del Sistema
- `Login`/`Register`: acceso al sistema
- `Dashboard`: vista principal según rol
- `Proyectos`: catálogo y detalle de proyectos
- `Workspace`: fases, tareas, evidencias, bitácora, rubricas
- `Cronograma`: seguimiento de entregas y planificación
- `Asistencia`: registro de asistencia escolar
- `Galería`: visualización de recursos, evidencia e imágenes
- `Community`: comunicación interna y reportes
- `Exportar` y `Historial`: para directores y administración

## Credenciales relevantes
- No se define un usuario predeterminado en el código fuente.
- Regístrate desde `frontend` o crea usuarios en Odoo según la configuración.
- Rol de proyecto administrador: `Rijo`.

## API utilizada y su implementación paso a paso
### Frontend
El cliente de API se encuentra en `frontend/src/api/odoo.js`.
Funciones clave:
- `odooLogin(email, password)` → POST `/auth/login`
- `odooRegister(datos)` → POST `/auth/register`
- `getClasses()` → GET `/classes`
- `createClass(payload)` → POST `/classes`
- `updateClass(id, payload)` → PUT `/classes/:id`
- `deleteClass(id)` → DELETE `/classes/:id`
- `getModules(classId)` → GET `/modules?classId=`
- `createModule(payload)` → POST `/modules`
- `updateModule(id, payload)` → PUT `/modules/:id`
- `deleteModule(id)` → DELETE `/modules/:id`
- `getAssignments(classId)` → GET `/assignments?classId=`
- `createAssignment(payload)` → POST `/assignments`
- `updateAssignment(id, payload)` → PUT `/assignments/:id`
- `deleteAssignment(id)` → DELETE `/assignments/:id`
- `getAttachmentUrl(id)` → GET `/attachments/:id`
- `submitAdmission(payload)` → POST `/admissions`
- `getAdmissionTalleres()` → GET `/admissions/talleres`
- `updateProfilePhoto(userId, fotoFile)` → PUT `/auth/avatar/:id`

La lógica de `frontend/src/api/odoo.js` realiza:
1. Resolución automática de la base de la API entre candidatos (`/api`, `http://127.0.0.1:3001/api`, `http://localhost:3001/api`).
2. Reintentos para códigos 404/502/503/504.
3. Normalización de URLs de archivos adjuntos Odoo.

### Backend
El backend expone rutas en `backend/index.js` y carga estas rutas:
- `/api/auth`
- `/api/classes`
- `/api/assignments`
- `/api/modules`
- `/api/attachments`
- `/api/admissions`
- `/api/teacher-applications`
- `/api/community`
- `/api/feed`
- `/api/projects`
- `/api/resources`
- `/api/project-collab`
- `/api/task-match`
- `/api/gallery`

La mayoría de las rutas llaman a funciones en `backend/services/odoo.js`, que maneja la conexión con Odoo y el envío de correo.

## Autor del desarrollado y Autor de administrador de proyecto
- Autor del desarrollo: Equipo de Sync Lab
- Autor administrador de proyecto: Rijo

## Documentación adicional
- [Acta de Proyecto](ACTA_PROYECTO.md)
- [Manual Técnico](MANUAL_TECNICO.md)
- [Manual de Usuario](MANUAL_USUARIO.md)
- [Cronograma de Actividades](CRONOGRAMA.md)
