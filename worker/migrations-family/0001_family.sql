-- 家族祠堂。姓名、称呼、照片、留言都在访客浏览器里加密后才传上来，这里只有密文；
-- 钥匙只在链接 # 后面，从不发给服务器。编号和管理口令也只存哈希。
CREATE TABLE IF NOT EXISTS family_shrines (
  sid INTEGER PRIMARY KEY AUTOINCREMENT,
  id_hash TEXT NOT NULL UNIQUE,
  admin_hash TEXT NOT NULL,
  meta TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS family_people (
  sid INTEGER NOT NULL,
  pid TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (sid, pid)
);
CREATE TABLE IF NOT EXISTS family_photos (
  sid INTEGER NOT NULL,
  pid TEXT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (sid, pid)
);
CREATE TABLE IF NOT EXISTS family_entries (
  sid INTEGER NOT NULL,
  eid TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (sid, eid)
);
CREATE INDEX IF NOT EXISTS idx_family_entries_time ON family_entries (sid, created_at);
-- 限频：bucket 是「盐 + 日期 + 动作 + IP」的哈希，每天都不同，两天后清掉，和祠堂没有关联。
CREATE TABLE IF NOT EXISTS family_rate (
  bucket TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  n INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_family_rate_day ON family_rate (day);
-- 每天的次数（建了几个、打开几次、上香几次、分享几次），只有数字。
CREATE TABLE IF NOT EXISTS family_stats (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, name)
);
