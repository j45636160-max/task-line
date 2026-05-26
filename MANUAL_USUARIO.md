# Manual de Usuario

## Introducción
Este manual explica el uso de la plataforma Sync Lab desde la perspectiva de los usuarios: estudiantes, docentes y directores.

## Iniciar sesión
1. Abre la aplicación en el navegador.
2. Ingresa tu correo electrónico y contraseña.
3. Presiona `Login`.
4. Si no tienes cuenta, utiliza `Register` para crear un usuario.

## Roles del sistema
- Estudiante: acceso a proyectos, tareas, entregas, evidencias y comunidad.
- Docente: acceso a gestión de proyectos, tareas, evaluaciones y retroalimentación.
- Director: acceso a exportaciones, historial y administración avanzada.

## Navegación principal
- `Dashboard` - vista principal según tu rol.
- `Proyectos` - catálogo, creación y detalles de proyectos.
- `Fases` - planificaciones de las etapas del proyecto.
- `Tareas` - administración y estado de tareas.
- `Cronograma` - calendario de hitos y entregas.
- `Incidencias` - registro de problemas durante el proyecto.
- `Versiones` - control de versiones de entregables.
- `Evidencias` - registro de pruebas y archivos.
- `Bitácora` - historial de acciones y cambios.
- `Rubricas` - criterios de evaluación.
- `Calificaciones` - revisión de notas.
- `Retroalimentación` - comentarios y mejoras.
- `Asistencia` - control de presencia académica.
- `Mensajes` - comunicación interna.
- `Repositorio` - acceso a fuentes y enlaces externos.
- `Indicadores` - métricas de avance.
- `Galería` - colecciones de recursos visuales.
- `Exportar` y `Historial` - funciones para rol director.

## Registro de admisión
1. Ve a la sección `Admission Form`.
2. Completa los datos personales y académicos.
3. Selecciona el taller o área técnica.
4. Envía la solicitud.
5. Espera la revisión y decisión del equipo.

## Gestión de proyectos
### Crear proyecto
1. Ve a `Proyectos`.
2. Haz clic en `Nuevo proyecto`.
3. Completa título, objetivos, alcance y otros datos.
4. Guarda el proyecto.

### Detalle de proyecto
- Revisa información general.
- Accede al workspace por fase.
- Crea tareas y asigna responsables.
- Adjunta entregables y enlaces.
- Consulta la bitácora y la retroalimentación.

## Espacio de trabajo del proyecto
- Navega entre secciones con el menú interno.
- Agrega tareas al tablero Kanban.
- Mueve tareas entre `Pendiente`, `En curso` y `Hecho`.
- Registra evidencias y versiones de entregas.
- Envía comentarios y observaciones.

## Uso de la comunidad
- Publica mensajes y comentarios.
- Responde a publicaciones.
- Reporta contenido inapropiado.
- Sigue a otros usuarios si está habilitado.

## Subida de archivos y evidencias
- Usa las funciones de adjuntos para cargar archivos.
- Los recursos pueden cargarse como PDF, ZIP o imágenes.
- Los archivos se muestran en la galería y están disponibles en el proyecto.

## Visualización de indicadores
- Consulta porcentajes de avance por fase.
- Revisa métricas de cumplimiento y calidad.
- Observa avisos de tareas atrasadas.

## Exportación y reportes (rol director)
- Accede a `Exportar` para generar informes.
- Consulta `Historial` para ver registros archivados.

## Resolución de problemas comunes
### No puedo iniciar sesión
- Verifica correo y contraseña.
- Comprueba que el backend está activo en `http://localhost:3001`.
- Si el backend no responde, inicia el servidor y recarga la página.

### No encuentro mis proyectos
- Asegúrate de estar en la ruta correcta: `Proyectos`.
- Verifica que el usuario tenga permisos y esté asignado a alguna clase/proyecto.

### No carga la galería o la comunidad
- Revisa que la API del backend esté disponible.
- Verifica errores de CORS si se accede desde otra dirección.

## Recomendaciones de uso
- Trabaja con un navegador moderno actualizado.
- Reinicia la aplicación si se detectan cambios en backend.
- Los docentes deben revisar rubricas y calificaciones periódicamente.
- Mantén las descripciones de tareas claras y completas.
