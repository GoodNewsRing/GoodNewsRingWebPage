import React, { useRef, useEffect, useCallback } from 'react';
import { useTheme } from '../../hooks/useTheme';
import { ThemeEffects, ParticleType } from '../../contexts/ThemeContext';
import './ThemeEffectsLayer.css';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  color: string;
}

interface ThemeEffectsLayerProps {
  effects?: ThemeEffects;
  className?: string;
}

export const ThemeEffectsLayer: React.FC<ThemeEffectsLayerProps> = ({ 
  effects: propEffects,
  className = '' 
}) => {
  const { currentTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationRef = useRef<number>();
  const gradientAngleRef = useRef(0);

  // 使用传入的 effects 或主题的 effects
  const effects = propEffects || currentTheme.effects;

  // 获取粒子颜色
  const getParticleColor = useCallback(() => {
    const colors = [
      currentTheme.colors.primary,
      currentTheme.colors.accent,
      currentTheme.colors.chart.primary,
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }, [currentTheme]);

  // 初始化粒子
  const initParticles = useCallback((canvas: HTMLCanvasElement, density: number, type: ParticleType) => {
    const count = Math.floor((canvas.width * canvas.height) / (10000 / density));
    const particles: Particle[] = [];

    for (let i = 0; i < count; i++) {
      const particle: Particle = {
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: type === 'snow' ? Math.random() * 0.5 + 0.2 : (Math.random() - 0.5) * 0.5,
        size: type === 'stars' ? Math.random() * 2 + 1 : Math.random() * 3 + 1,
        opacity: Math.random() * 0.5 + 0.3,
        color: getParticleColor(),
      };
      particles.push(particle);
    }

    return particles;
  }, [getParticleColor]);


  // 绘制粒子
  const drawParticle = useCallback((
    ctx: CanvasRenderingContext2D, 
    particle: Particle, 
    type: ParticleType
  ) => {
    ctx.save();
    ctx.globalAlpha = particle.opacity;
    ctx.fillStyle = particle.color;

    switch (type) {
      case 'dots':
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'stars':
        drawStar(ctx, particle.x, particle.y, 5, particle.size * 2, particle.size);
        break;

      case 'snow':
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
        // 添加雪花光晕
        ctx.globalAlpha = particle.opacity * 0.3;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * 2, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'lines':
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x + particle.vx * 20, particle.y + particle.vy * 20);
        ctx.stroke();
        break;
    }

    ctx.restore();
  }, []);

  // 绘制星形
  const drawStar = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerRadius: number,
    innerRadius: number
  ) => {
    let rot = (Math.PI / 2) * 3;
    let x = cx;
    let y = cy;
    const step = Math.PI / spikes;

    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);

    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      ctx.lineTo(x, y);
      rot += step;

      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      ctx.lineTo(x, y);
      rot += step;
    }

    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
    ctx.fill();
  };

  // 更新粒子位置
  const updateParticles = useCallback((
    canvas: HTMLCanvasElement,
    particles: Particle[],
    speed: number,
    type: ParticleType
  ) => {
    const speedFactor = speed / 50;

    particles.forEach(particle => {
      particle.x += particle.vx * speedFactor;
      particle.y += particle.vy * speedFactor;

      // 边界处理
      if (particle.x < 0) particle.x = canvas.width;
      if (particle.x > canvas.width) particle.x = 0;
      if (particle.y < 0) particle.y = canvas.height;
      if (particle.y > canvas.height) particle.y = 0;

      // 星星闪烁效果
      if (type === 'stars') {
        particle.opacity += (Math.random() - 0.5) * 0.05;
        particle.opacity = Math.max(0.2, Math.min(0.8, particle.opacity));
      }
    });
  }, []);


  // 绘制连线（用于 lines 类型）
  const drawConnections = useCallback((
    ctx: CanvasRenderingContext2D,
    particles: Particle[],
    maxDistance: number = 100
  ) => {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < maxDistance) {
          ctx.save();
          ctx.globalAlpha = (1 - distance / maxDistance) * 0.2;
          ctx.strokeStyle = particles[i].color;
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }, []);

  // 动画循环
  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !effects) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 清除画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 绘制渐变动画背景
    if (effects.gradientAnimation) {
      gradientAngleRef.current += effects.animationSpeed / 1000;
      const gradient = ctx.createLinearGradient(
        canvas.width / 2 + Math.cos(gradientAngleRef.current) * canvas.width / 2,
        canvas.height / 2 + Math.sin(gradientAngleRef.current) * canvas.height / 2,
        canvas.width / 2 - Math.cos(gradientAngleRef.current) * canvas.width / 2,
        canvas.height / 2 - Math.sin(gradientAngleRef.current) * canvas.height / 2
      );
      gradient.addColorStop(0, `${currentTheme.colors.primary}10`);
      gradient.addColorStop(0.5, `${currentTheme.colors.accent}08`);
      gradient.addColorStop(1, `${currentTheme.colors.secondary}10`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // 绘制粒子
    if (effects.particleEnabled && particlesRef.current.length > 0) {
      updateParticles(canvas, particlesRef.current, effects.particleSpeed, effects.particleType);
      
      particlesRef.current.forEach(particle => {
        drawParticle(ctx, particle, effects.particleType);
      });

      // 绘制连线
      if (effects.particleType === 'lines' || effects.particleType === 'dots') {
        drawConnections(ctx, particlesRef.current);
      }
    }

    animationRef.current = requestAnimationFrame(animate);
  }, [effects, currentTheme, updateParticles, drawParticle, drawConnections]);

  // 处理画布大小
  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // 重新初始化粒子
    if (effects?.particleEnabled) {
      particlesRef.current = initParticles(canvas, effects.particleDensity, effects.particleType);
    }
  }, [effects, initParticles]);

  // 初始化和清理
  useEffect(() => {
    if (!effects?.particleEnabled && !effects?.gradientAnimation) {
      return;
    }

    handleResize();
    window.addEventListener('resize', handleResize);
    animationRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [effects, handleResize, animate]);

  // 如果没有启用任何效果，不渲染
  if (!effects?.particleEnabled && !effects?.gradientAnimation) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      className={`theme-effects-layer ${className}`}
      aria-hidden="true"
    />
  );
};

export default ThemeEffectsLayer;
