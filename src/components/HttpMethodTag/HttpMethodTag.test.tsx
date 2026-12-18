import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import HttpMethodTag, { HTTP_METHOD_COLORS, HttpMethod } from './HttpMethodTag';

describe('HttpMethodTag', () => {
  test('uppercases the method and uses its mapped color', () => {
    const { container } = render(<HttpMethodTag method="post" />);
    expect(screen.getByText('POST')).toBeInTheDocument();
    const tag = container.querySelector('.http-method-tag')!;
    expect(tag).toHaveClass('http-method-tag-default');
    expect(tag).toHaveClass('ant-tag-has-color');
    expect((tag as HTMLElement).style.backgroundColor).toBe('rgb(24, 144, 255)');
  });

  test('falls back to default color for unknown methods but still uppercases', () => {
    const { container } = render(<HttpMethodTag method="trace" />);
    expect(screen.getByText('TRACE')).toBeInTheDocument();
    const tag = container.querySelector('.http-method-tag') as HTMLElement;
    // 未知方法没有映射色，antd Tag 不会挂上自定义背景色。
    expect(tag).not.toHaveClass('ant-tag-has-color');
    expect(tag.style.backgroundColor).toBe('');
  });

  test.each(['small', 'default', 'large'] as const)('applies %s size class', (size) => {
    const { container } = render(<HttpMethodTag method="GET" size={size} />);
    expect(container.querySelector('.http-method-tag')).toHaveClass(`http-method-tag-${size}`);
  });

  test('every supported method has a mapped color', () => {
    const methods: HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
    for (const method of methods) {
      expect(HTTP_METHOD_COLORS[method]).toMatch(/#/);
    }
  });
});
