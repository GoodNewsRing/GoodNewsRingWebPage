import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Table,
  Card,
  Input,
  Button,
  Space,
  Tag,
  message,
  Select,
  Statistic,
  Row,
  Col,
  Popconfirm,
  Typography,
  Avatar,
} from 'antd';
import {
  SearchOutlined,
  UserOutlined,
  StopOutlined,
  CheckCircleOutlined,
  CrownOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';


const { Search } = Input;
const { Option } = Select;
const { Title } = Typography;

interface User {
  id: number;
  username: string;
  email: string;
  avatar: string;
  is_admin: boolean;
  is_banned: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

interface UserStats {
  total_users: number;
  active_users: number;
  banned_users: number;
  admin_users: number;
}

interface UserListResponse {
  users: User[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

const UserManagement: React.FC = () => {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // 获取用户统计信息
  const fetchUserStats = async () => {
    try {
      const response = await api.get('/admin/users/stats');
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch user stats:', error);
    }
  };

  // 获取用户列表
  const fetchUsers = async (page = 1, pageSize = 20, search = '', status = 'all') => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: pageSize,
        search,
        status: status === 'all' ? undefined : status,
      };

      const response = await api.get('/admin/users', { params });
      if (response.data.success) {
        const data: UserListResponse = response.data.data;
        setUsers(data.users);
        setPagination({
          current: data.page,
          pageSize: data.page_size,
          total: data.total,
        });
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
      message.error(t('userManagement.messages.fetchFailed'));
    } finally {
      setLoading(false);
    }
  };

  // 封禁用户
  const banUser = async (userId: number) => {
    try {
      const response = await api.post(`/admin/users/${userId}/ban`);
      if (response.data.success) {
        message.success(t('userManagement.messages.banSuccess'));
        fetchUsers(pagination.current, pagination.pageSize, searchText, statusFilter);
        fetchUserStats();
      }
    } catch (error: any) {
      message.error(error.response?.data?.error || t('userManagement.messages.operationFailed'));
    }
  };

  // 解封用户
  const unbanUser = async (userId: number) => {
    try {
      const response = await api.post(`/admin/users/${userId}/unban`);
      if (response.data.success) {
        message.success(t('userManagement.messages.unbanSuccess'));
        fetchUsers(pagination.current, pagination.pageSize, searchText, statusFilter);
        fetchUserStats();
      }
    } catch (error: any) {
      message.error(error.response?.data?.error || t('userManagement.messages.operationFailed'));
    }
  };

  // 设置管理员权限
  const setUserAdmin = async (userId: number, isAdmin: boolean) => {
    try {
      const response = await api.post(`/admin/users/${userId}/set-admin`, {
        is_admin: isAdmin,
      });
      if (response.data.success) {
        message.success(isAdmin ? t('userManagement.messages.makeAdminSuccess') : t('userManagement.messages.removeAdminSuccess'));
        fetchUsers(pagination.current, pagination.pageSize, searchText, statusFilter);
        fetchUserStats();
      }
    } catch (error: any) {
      message.error(error.response?.data?.error || t('userManagement.messages.operationFailed'));
    }
  };

  // 处理搜索
  const handleSearch = (value: string) => {
    setSearchText(value);
    fetchUsers(1, pagination.pageSize, value, statusFilter);
  };

  // 处理状态过滤
  const handleStatusFilter = (value: string) => {
    setStatusFilter(value);
    fetchUsers(1, pagination.pageSize, searchText, value);
  };

  // 处理分页变化
  const handleTableChange = (paginationInfo: any) => {
    fetchUsers(paginationInfo.current, paginationInfo.pageSize, searchText, statusFilter);
  };

  // 刷新数据
  const handleRefresh = () => {
    fetchUsers(pagination.current, pagination.pageSize, searchText, statusFilter);
    fetchUserStats();
  };

  useEffect(() => {
    fetchUsers();
    fetchUserStats();
  }, []);

  const columns = [
    {
      title: t('userManagement.table.user'),
      dataIndex: 'username',
      key: 'username',
      render: (text: string, record: User) => (
        <Space>
          <Avatar src={record.avatar} icon={<UserOutlined />} />
          <div>
            <div>{text}</div>
            <div style={{ fontSize: '12px', color: '#666' }}>{record.email}</div>
          </div>
        </Space>
      ),
    },
    {
      title: t('userManagement.table.status'),
      key: 'status',
      render: (record: User) => (
        <Space>
          {record.is_admin && <Tag color="gold" icon={<CrownOutlined />}>{t('userManagement.roles.admin')}</Tag>}
          {record.is_banned ? (
            <Tag color="red" icon={<StopOutlined />}>{t('userManagement.status.banned')}</Tag>
          ) : (
            <Tag color="green" icon={<CheckCircleOutlined />}>{t('userManagement.status.active')}</Tag>
          )}
        </Space>
      ),
    },
    {
      title: t('userManagement.table.lastLogin'),
      dataIndex: 'last_login_at',
      key: 'last_login_at',
      sorter: (a: User, b: User) => {
        if (!a.last_login_at && !b.last_login_at) return 0;
        if (!a.last_login_at) return 1;
        if (!b.last_login_at) return -1;
        return new Date(a.last_login_at).getTime() - new Date(b.last_login_at).getTime();
      },
      render: (text: string | null) => {
        if (!text) {
          return <span style={{ color: '#999' }}>{t('userManagement.table.neverLoggedIn')}</span>;
        }
        const date = new Date(text);
        return (
          <div>
            <div>{date.toLocaleDateString()}</div>
            <div style={{ fontSize: '12px', color: '#666' }}>
              {date.toLocaleTimeString()}
            </div>
          </div>
        );
      },
    },
    {
      title: t('userManagement.table.createdAt'),
      dataIndex: 'created_at',
      key: 'created_at',
      sorter: (a: User, b: User) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      defaultSortOrder: 'descend' as const,
      render: (text: string) => {
        const date = new Date(text);
        return (
          <div>
            <div>{date.toLocaleDateString()}</div>
            <div style={{ fontSize: '12px', color: '#666' }}>
              {date.toLocaleTimeString()}
            </div>
          </div>
        );
      },
    },
    {
      title: t('userManagement.table.actions'),
      key: 'action',
      render: (record: User) => (
        <Space>
          {record.is_banned ? (
            <Button
              type="primary"
              size="small"
              onClick={() => unbanUser(record.id)}
            >
              {t('userManagement.actions.unban')}
            </Button>
          ) : (
            <Popconfirm
              title={t('userManagement.messages.banConfirm')}
              onConfirm={() => banUser(record.id)}
              okText={t('common.confirm')}
              cancelText={t('common.cancel')}
            >
              <Button
                danger
                size="small"
                disabled={record.id === currentUser?.id || record.is_admin}
              >
                {t('userManagement.actions.ban')}
              </Button>
            </Popconfirm>
          )}
          
          {record.is_admin ? (
            <Popconfirm
              title={t('userManagement.messages.removeAdminConfirm')}
              onConfirm={() => setUserAdmin(record.id, false)}
              okText={t('common.confirm')}
              cancelText={t('common.cancel')}
            >
              <Button size="small" disabled={record.id === currentUser?.id}>
                {t('userManagement.actions.removeAdmin')}
              </Button>
            </Popconfirm>
          ) : (
            <Popconfirm
              title={t('userManagement.messages.makeAdminConfirm')}
              onConfirm={() => setUserAdmin(record.id, true)}
              okText={t('common.confirm')}
              cancelText={t('common.cancel')}
            >
              <Button type="primary" size="small">
                {t('userManagement.actions.makeAdmin')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>{t('userManagement.title')}</Title>
      <div style={{ marginBottom: '16px', color: '#666' }}>
        {t('userManagement.description')}
      </div>
      
      {/* 统计信息 */}
      {stats && (
        <Row gutter={16} style={{ marginBottom: '24px' }}>
          <Col span={6}>
            <Card>
              <Statistic title={t('userManagement.stats.totalUsers')} value={stats.total_users} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title={t('userManagement.stats.activeUsers')} value={stats.active_users} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title={t('userManagement.stats.bannedUsers')} value={stats.banned_users} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title={t('userManagement.stats.adminUsers')} value={stats.admin_users} />
            </Card>
          </Col>
        </Row>
      )}

      {/* 搜索和过滤 */}
      <Card style={{ marginBottom: '16px' }}>
        <Space>
          <Search
            placeholder={t('userManagement.searchPlaceholder')}
            allowClear
            enterButton={<SearchOutlined />}
            size="middle"
            onSearch={handleSearch}
            style={{ width: 300 }}
          />
          <Select
            value={statusFilter}
            onChange={handleStatusFilter}
            style={{ width: 120 }}
          >
            <Option value="all">{t('userManagement.statusFilter.all')}</Option>
            <Option value="active">{t('userManagement.statusFilter.active')}</Option>
            <Option value="banned">{t('userManagement.statusFilter.banned')}</Option>
          </Select>
          <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
            {t('userManagement.actions.refresh')}
          </Button>
        </Space>
      </Card>

      {/* 用户列表 */}
      <Card>
        <Table
          columns={columns}
          dataSource={users}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) =>
              t('userManagement.pagination.total', { start: range[0], end: range[1], total }),
          }}
          onChange={handleTableChange}
        />
      </Card>
    </div>
  );
};

export default UserManagement;
