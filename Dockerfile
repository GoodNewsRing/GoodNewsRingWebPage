# 前端独立 Dockerfile for GoodNewsRingWebPage
# 多阶段构建：构建阶段 + 运行阶段

# 阶段1: 构建前端应用
FROM node:18-alpine AS builder

WORKDIR /app

# 复制package文件并安装依赖
COPY package*.json ./
RUN npm install

# 复制源码并构建
COPY . .

# 构建时可注入后端地址
ARG VITE_API_BASE_URL=http://localhost:58306
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build

# 阶段2: 运行时镜像 - 使用nginx提供静态文件服务
FROM nginx:alpine

# 删除默认的nginx配置并复制自定义配置（避免 legacy builder 不支持 heredoc COPY）
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 从构建阶段复制构建产物
COPY --from=builder /app/dist /usr/share/nginx/html

# 暴露端口
EXPOSE 58307

# 健康检查
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:58307/health || exit 1

# 启动nginx
CMD ["nginx", "-g", "daemon off;"]
