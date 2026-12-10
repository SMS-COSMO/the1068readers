<p align="center">
  <a href="https://fm.the1068.pictures" target="_blank" rel="noopener noreferrer">
    <img width="500" src="https://github.com/user-attachments/assets/c982b915-9419-4142-ab95-a30a4ec44ff2" alt="the1068readers logo">
  </a>
</p>

<p align="center">
A simple yet powerful book review system
</p>

<p align="center">
  <a href="https://nuxt.com"><img src="https://img.shields.io/badge/Built%20With%20Nuxt-18181B?logo=nuxt.js" alt="Nuxt Website"></a>
  <!--<a href="https://stats.uptimerobot.com/AGNLNIrGM6"><img src="https://img.shields.io/uptimerobot/ratio/7/m795876635-3a8b812dbc51e838cfb3229a" alt="Uptime"></a>-->
</p>

## Contributors

<a href="https://github.com/sms-cosmo/the1068readers/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=sms-cosmo/the1068readers" />
</a>

## 部署

数据库结构用 Drizzle 管理，schema 改动随代码一起上线，**部署后必须执行一次迁移**：

```bash
pnpm db:push
```

`pnpm db:push` 会按 `server/db/schema.ts` 给已有表补列、改默认值，已存在的数据不受影响。
例如 `posts.tags` 列（JSON 数组，`notNull().default([])`）上线后，**老数据没有该字段，序列化时自动按 `[]` 返回**，前端在字段未上线或历史数据缺省时均无感降级。

## License

[GPL v3](./LICENSE) &copy; 2024 the1068fm contributors
