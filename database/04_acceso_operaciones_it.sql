/* =============================================================================
   CONTROL DE USUARIOS - 04. Acceso a "Operaciones IT" del Portal
   -----------------------------------------------------------------------------
   El Portal solo deja entrar a la tarjeta "Operaciones IT" a quien está en la tabla PortalC_Soporte_Usuarios con Activo = 1

   Este script agrega a una persona a esa tabla. Si ya está, solo la activa.

   ============================================================================= */
USE [Dev-QA];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;          -- si algo falla, se deshace todo
GO

-- ---- Datos de la persona (cambiar aquí) ------------------------------------
DECLARE @nombre    varchar(100) = 'Javier Alberto Zepeda Aguirre';
DECLARE @correo    varchar(100) = 'javier_zepeda@codaca.com.gt';
DECLARE @area      varchar(50)  = 'IT';
DECLARE @rol       varchar(20)  = 'ANALISTA';     -- los que hay: ANALISTA, JEFE
DECLARE @categoria varchar(50)  = 'IT-DEV';       -- igual que Nery
-- ----------------------------------------------------------------------------

BEGIN TRANSACTION;

IF EXISTS (SELECT 1 FROM dbo.PortalC_Soporte_Usuarios WHERE Email = @correo)
BEGIN
    UPDATE dbo.PortalC_Soporte_Usuarios
    SET Activo = 1
    WHERE Email = @correo;

    PRINT 'Ya estaba en la tabla: se dejó activo.';
END
ELSE
BEGIN
    -- Id es identity; Activo y FechaRegistro tienen valor por defecto, pero se ponen claros
    INSERT INTO dbo.PortalC_Soporte_Usuarios (Nombre, Email, Area, Rol, Activo, FechaRegistro, cod_categoria)
    VALUES (@nombre, @correo, @area, @rol, 1, GETDATE(), @categoria);

    PRINT 'Agregado al equipo de IT del Portal.';
END

COMMIT TRANSACTION;
GO

-- Revisión: debe salir la persona con Activo = 1
SELECT Id, Nombre, Email, Area, Rol, Activo, FechaRegistro, cod_categoria
FROM dbo.PortalC_Soporte_Usuarios
ORDER BY Id;
GO

/* ---- Para deshacerlo -------------------------------------------------------
UPDATE dbo.PortalC_Soporte_Usuarios SET Activo = 0 WHERE Email = 'javier_zepeda@codaca.com.gt';
   (o DELETE ... WHERE Email = ... si se agregó solo para probar)
---------------------------------------------------------------------------- */
