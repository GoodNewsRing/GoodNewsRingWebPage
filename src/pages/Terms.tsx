import React from 'react';
import { Typography, Button } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const { Title, Paragraph, Text } = Typography;

const Terms: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div style={{ minHeight: '100vh', background: '#fff' }}>
      <div style={{ maxWidth: 800, margin: '0 auto', padding: '48px 24px' }}>
        <Button
          type="text"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(-1)}
          style={{ marginBottom: 24, padding: 0 }}
        >
          {t('common.back')}
        </Button>

        <Title level={2} style={{ fontWeight: 400 }}>{t('terms.title')}</Title>
        <Text type="secondary">{t('terms.lastUpdated')}</Text>

        <div style={{ marginTop: 32 }}>
          <Title level={4}>{t('terms.section1Title')}</Title>
          <Paragraph>{t('terms.section1Content')}</Paragraph>

          <Title level={4}>{t('terms.section2Title')}</Title>
          <Paragraph>{t('terms.section2Content')}</Paragraph>
          <Paragraph style={{ whiteSpace: 'pre-line' }}>{t('terms.section2List')}</Paragraph>

          <Title level={4}>{t('terms.section3Title')}</Title>
          <Paragraph>{t('terms.section3Content')}</Paragraph>
          <Paragraph style={{ whiteSpace: 'pre-line' }}>{t('terms.section3List')}</Paragraph>

          <Title level={4}>{t('terms.section4Title')}</Title>
          <Paragraph>{t('terms.section4Content')}</Paragraph>

          <Title level={4}>{t('terms.section5Title')}</Title>
          <Paragraph>{t('terms.section5Content')}</Paragraph>

          <Title level={4}>{t('terms.section6Title')}</Title>
          <Paragraph>{t('terms.section6Content')}</Paragraph>

          <Title level={4}>{t('terms.section7Title')}</Title>
          <Paragraph>{t('terms.section7Content')}</Paragraph>

          <Title level={4}>{t('terms.section8Title')}</Title>
          <Paragraph>{t('terms.section8Content')}</Paragraph>
        </div>
      </div>
    </div>
  );
};

export default Terms;
