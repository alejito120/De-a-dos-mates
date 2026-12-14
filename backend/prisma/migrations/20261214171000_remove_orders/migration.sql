BEGIN TRY

BEGIN TRAN;

-- DropForeignKey
ALTER TABLE [dbo].[OrderItem] DROP CONSTRAINT [OrderItem_orderId_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[OrderItem] DROP CONSTRAINT [OrderItem_productId_fkey];

-- DropTable
DROP TABLE [dbo].[OrderItem];

-- DropTable
DROP TABLE [dbo].[Order];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
