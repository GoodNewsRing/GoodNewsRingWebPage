import React from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircleFilled } from '@ant-design/icons';
import './OnboardingChecklist.css';

/**
 * 新手上手检查表：把「从注册到第一次听到锣」拆成 5 步，让新用户知道自己在哪、下一步去哪。
 *
 * 为什么不用现成的 Steps 组件：antd 的 Steps 是线性向导，只能一张一步；
 * 这里要的是「仪表盘上一眼扫完的清单」——5 行，每行可点可勾，全部完成时收敛成一句话。
 *
 * 硬规则：
 *   1. 后端说 done 的步骤不给路径，渲染成不可点击的勾选态，不能让人点进已完成的步骤里乱改。
 *   2. 未完成步骤的 path 一定非空（后端在前置条件不足时退回最该做的一步），
 *      前端不做二次兜底跳转，避免两套路径逻辑漂移。
 *   3. 全部完成时收起清单，只留一行完成态——已经做完的事不需要再占版面，
 *      但完成态本身要显示（它是「配齐了」的唯一确认）。
 */

export interface OnboardingStep {
  code: 'product' | 'metric' | 'alert' | 'channel' | 'first_ring' | string;
  done: boolean;
  path?: string;
}

export interface OnboardingChecklistData {
  steps: OnboardingStep[];
  total: number;
  done_count: number;
  all_done: boolean;
  next_step?: string;
  next_path?: string;
}

interface Props {
  checklist: OnboardingChecklistData;
  onGo: (path: string) => void;
}

const DashboardOnboardingChecklist: React.FC<Props> = ({ checklist, onGo }) => {
  const { t } = useTranslation();

  if (!checklist || checklist.steps.length === 0) {
    return null;
  }

  if (checklist.all_done) {
    return (
      <div className="onboarding-done">
        <CheckCircleFilled className="onboarding-done-icon" />
        <span>{t('dashboard.onboardingDone')}</span>
      </div>
    );
  }

  return (
    <div className="onboarding-list">
      <div className="onboarding-progress">
        {t('dashboard.onboardingProgress', {
          done: checklist.done_count,
          total: checklist.total,
        })}
      </div>
      <ol className="onboarding-steps">
        {checklist.steps.map((step, index) => {
          const isNext = !step.done && step.code === checklist.next_step;
          return (
            <li
              key={step.code}
              className={`onboarding-step ${step.done ? 'done' : 'pending'} ${isNext ? 'next' : ''} ${
                step.done ? '' : 'clickable'
              }`}
              onClick={step.done ? undefined : () => onGo(step.path || '/products/create')}
              onKeyDown={
                step.done
                  ? undefined
                  : (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onGo(step.path || '/products/create');
                      }
                    }
              }
              role={step.done ? undefined : 'button'}
              tabIndex={step.done ? undefined : 0}
            >
              <span className="onboarding-index">
                {step.done ? <CheckCircleFilled /> : index + 1}
              </span>
              <span className="onboarding-text">
                <span className="onboarding-title">{t(`dashboard.onboarding.${step.code}Title`)}</span>
                <span className="onboarding-desc">
                  {t(`dashboard.onboarding.${step.code}Desc`)}
                </span>
              </span>
              {isNext && <span className="onboarding-next-tag">{t('dashboard.onboardingNext')}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default DashboardOnboardingChecklist;
