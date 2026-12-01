IF OBJECT_ID(N'dbo.users', N'U') IS NULL
CREATE TABLE [users] (
  id VARCHAR(36) PRIMARY KEY, name NVARCHAR(100) NOT NULL, email NVARCHAR(254) NOT NULL UNIQUE,
  password NVARCHAR(150) NOT NULL, role VARCHAR(20) NOT NULL, active INT NOT NULL DEFAULT 1,
  protected INT NOT NULL DEFAULT 0
);
IF OBJECT_ID(N'dbo.announcements', N'U') IS NULL
CREATE TABLE [announcements] (
  id VARCHAR(36) PRIMARY KEY, title NVARCHAR(150) NOT NULL, body NVARCHAR(MAX) NOT NULL,
  category NVARCHAR(40) NOT NULL, priority VARCHAR(15) NOT NULL, status VARCHAR(15) NOT NULL,
  authorId VARCHAR(36) NOT NULL REFERENCES [users](id), createdAt VARCHAR(24) NOT NULL,
  updatedAt VARCHAR(24) NOT NULL, publishedAt VARCHAR(24) NULL, expiresAt VARCHAR(24) NULL,
  blobId VARCHAR(36) NULL, fileName NVARCHAR(150) NULL, fileType VARCHAR(40) NULL
);
IF OBJECT_ID(N'dbo.sessions', N'U') IS NULL
CREATE TABLE [sessions] (
  token VARCHAR(64) PRIMARY KEY, userId VARCHAR(36) NOT NULL REFERENCES [users](id),
  expiresAt VARCHAR(24) NOT NULL
);
IF OBJECT_ID(N'dbo.receipts', N'U') IS NULL
CREATE TABLE [receipts] (
  userId VARCHAR(36) NOT NULL REFERENCES [users](id),
  announcementId VARCHAR(36) NOT NULL REFERENCES [announcements](id),
  readAt VARCHAR(24) NOT NULL, PRIMARY KEY (userId, announcementId)
);
IF OBJECT_ID(N'dbo.registration_requests', N'U') IS NULL
CREATE TABLE [registration_requests] (
  email NVARCHAR(254) PRIMARY KEY, tokenHash VARCHAR(64) NOT NULL UNIQUE, expiresAt VARCHAR(24) NOT NULL
);
