import React, { useEffect } from 'react';
import { ColorPicker, Form, Input, Modal, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import PinIconPicker, { DEFAULT_PIN_ICON_KEY, renderPinIcon, resolvePinIconKey } from './PinIconPicker';
import type { PinnedProduct, PinnedProductDisplay } from '../services/pinnedProductService';

const { Text } = Typography;

export interface PinDisplayModalProps {
  /** 当前正在编辑的 pin；为空表示弹窗关闭 */
  pin: PinnedProduct | null;
  open: boolean;
  saving?: boolean;
  onCancel: () => void;
  /** 保存。把 ColorPicker 的完整色值统一转成 hex 字符串后再提交 */
  onSubmit: (display: PinnedProductDisplay) => void;
}

/**
 * 编辑导航栏展示的弹窗：简称 / 图标 / 颜色，带实时预览。
 *
 * 顶栏固定产品管理与产品详情页共用同一个弹窗，避免两处各写一套表单后
 * 校验、截断、颜色格式慢慢跑偏。
 */
const PinDisplayModal: React.FC<PinDisplayModalProps> = ({ pin, open, saving, onCancel, onSubmit }) => {
  const { t } = useTranslation();
  const [form] = Form.useForm();

  const previewAlias = Form.useWatch('alias', form);
  const previewIcon = Form.useWatch('icon', form);
  const previewColor = Form.useWatch('color', form);

  // 打开时用当前 pin 的值回填。放在 effect 里，保证表单已挂载后再赋值。
  useEffect(() => {
    if (!open || !pin) return;
    form.setFieldsValue({
      alias: pin.alias || '',
      icon: resolvePinIconKey(pin.icon),
      color: pin.color || '',
    });
  }, [open, pin, form]);

  const toHex = (value: unknown): string => {
    if (!value) return '';
    return typeof value === 'string' ? value : (value as { toHexString: () => string }).toHexString();
  };

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      onSubmit({
        alias: (values.alias || '').trim(),
        icon: values.icon || '',
        color: toHex(values.color),
      });
    } catch (error: any) {
      // 表单校验失败不弹错误提示（antd 已在字段上标红）
      if (error?.errorFields) return;
      throw error;
    }
  };

  return (
    <Modal
      title={t('pinnedProducts.editDisplay')}
      open={open}
      onCancel={onCancel}
      onOk={handleOk}
      okText={t('pinnedProducts.saveDisplay')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      destroyOnClose
    >
      {pin && (
        <>
          <Text type="secondary" className="display-modal-product">
            {pin.product.name}
          </Text>
          <Form form={form} layout="vertical" preserve={false}>
            <Form.Item
              name="alias"
              label={t('pinnedProducts.aliasLabel')}
              extra={t('pinnedProducts.aliasExtra')}
              rules={[{ max: 32, message: t('pinnedProducts.aliasExtra') }]}
            >
              <Input
                placeholder={t('pinnedProducts.aliasPlaceholder')}
                maxLength={32}
                showCount
                allowClear
              />
            </Form.Item>
            <Form.Item name="icon" label={t('pinnedProducts.iconLabel')}>
              <PinIconPicker />
            </Form.Item>
            <Form.Item name="color" label={t('pinnedProducts.colorLabel')}>
              <ColorPicker
                allowClear
                showText
                format="hex"
                presets={[
                  {
                    label: t('pinnedProducts.colorLabel'),
                    colors: ['#f5222d', '#fa8c16', '#faad14', '#52c41a', '#13c2c2', '#1677ff', '#722ed1', '#eb2f96'],
                  },
                ]}
              />
            </Form.Item>
            <div className="display-preview">
              <Text type="secondary">{t('pinnedProducts.previewLabel')}</Text>
              <span
                className="display-preview-pill"
                style={previewColor ? { color: toHex(previewColor) } : undefined}
              >
                {resolvePinIconKey(previewIcon) !== DEFAULT_PIN_ICON_KEY && (
                  <span className="display-preview-icon">{renderPinIcon(previewIcon)}</span>
                )}
                <span className="display-preview-name">
                  {previewAlias?.trim() || pin.product.name}
                </span>
              </span>
            </div>
          </Form>
        </>
      )}
    </Modal>
  );
};

export default PinDisplayModal;
