import React from 'react';
import { Typography, Button } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const { Title, Paragraph, Text } = Typography;

const Privacy: React.FC = () => {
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

        <Title level={2} style={{ fontWeight: 400 }}>{t('privacy.title')}</Title>
        <Text type="secondary">{t('privacy.lastUpdated')}</Text>

        <div style={{ marginTop: 32 }}>
          <Title level={4}>{t('privacy.section1Title')}</Title>
          <Paragraph>{t('privacy.section1Content')}</Paragraph>
          <Paragraph><strong>{t('privacy.section1Account')}</strong></Paragraph>
          <Paragraph><strong>{t('privacy.section1Usage')}</strong></Paragraph>
          <Paragraph><strong>{t('privacy.section1Log')}</strong></Paragraph>

          <Title level={4}>{t('privacy.section2Title')}</Title>
          <Paragraph>{t('privacy.section2Content')}</Paragraph>
          <Paragraph style={{ whiteSpace: 'pre-line' }}>{t('privacy.section2List')}</Paragraph>

          <Title level={4}>{t('privacy.section3Title')}</Title>
          <Paragraph>{t('privacy.section3Content')}</Paragraph>
          <Paragraph style={{ whiteSpace: 'pre-line' }}>{t('privacy.section3List')}</Paragraph>

          <Title level={4}>{t('privacy.section4Title')}</Title>
          <Paragraph>{t('privacy.section4Content')}</Paragraph>
          <Paragraph style={{ whiteSpace: 'pre-line' }}>{t('privacy.section4List')}</Paragraph>

          <Title level={4}>{t('privacy.section5Title')}</Title>
          <Paragraph>{t('privacy.section5Content')}</Paragraph>

          <Title level={4}>{t('privacy.section6Title')}</Title>
          <Paragraph>{t('privacy.section6Content')}</Paragraph>
          <Paragraph style={{ whiteSpace: 'pre-line' }}>{t('privacy.section6List')}</Paragraph>

          <Title level={4}>{t('privacy.section7Title')}</Title>
          <Paragraph>{t('privacy.section7Content')}</Paragraph>
          <Paragraph style={{ whiteSpace: 'pre-line' }}>{t('privacy.section7List')}</Paragraph>

          <Title level={4}>{t('privacy.section8Title')}</Title>
          <Paragraph>{t('privacy.section8Content')}</Paragraph>

          <Title level={4}>{t('privacy.section9Title')}</Title>
          <Paragraph>{t('privacy.section9Content')}</Paragraph>

          <Title level={4}>{t('privacy.section10Title')}</Title>
          <Paragraph>{t('privacy.section10Content')}</Paragraph>
        </div>
      </div>
    </div>
  );
};

export default Privacy;
