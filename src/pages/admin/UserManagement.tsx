import React, { useState, useEffect } from 'react';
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
      console.error('获取用户统计失败:', error);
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
      console.error('获取用户列表失败:', error);
      message.error('获取用户列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 封禁用户
  const banUser = async (userId: number) => {
    try {
      const response = await api.post(`/admin/users/${userId}/ban`);
      if (response.data.success) {
        message.success('用户已封禁');
        fetchUsers(pagination.current, pagination.pageSize, searchText, statusFilter);
        fetchUserStats();
      }
    } catch (error: any) {
      message.error(error.response?.data?.error || '封禁用户失败');
    }
  };

  // 解封用户
  const unbanUser = async (userId: number) => {
    try {
      const response = await api.post(`/admin/users/${userId}/unban`);
      if (response.data.success) {
        message.success('用户已解封');
        fetchUsers(pagination.current, pagination.pageSize, searchText, statusFilter);
        fetchUserStats();
      }
    } catch (error: any) {
      message.error(error.response?.data?.error || '解封用户失败');
    }
  };

  // 设置管理员权限
  const setUserAdmin = async (userId: number, isAdmin: boolean) => {
    try {
      const response = await api.post(`/admin/users/${userId}/set-admin`, {
        is_admin: isAdmin,
      });
      if (response.data.success) {
        message.success(isAdmin ? '用户已设置为管理员' : '用户管理员权限已取消');
        fetchUsers(pagination.current, pagination.pageSize, searchText, statusFilter);
        fetchUserStats();
      }
    } catch (error: any) {
      message.error(error.response?.data?.error || '设置管理员权限失败');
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
      title: '用户',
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
      title: '状态',
      key: 'status',
      render: (record: User) => (
        <Space>
          {record.is_admin && <Tag color="gold" icon={<CrownOutlined />}>管理员</Tag>}
          {record.is_banned ? (
            <Tag color="red" icon={<StopOutlined />}>已封禁</Tag>
          ) : (
            <Tag color="green" icon={<CheckCircleOutlined />}>正常</Tag>
          )}
        </Space>
      ),
    },
    {
      title: '最后登录时间',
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
          return <span style={{ color: '#999' }}>从未登录</span>;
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
      title: '注册时间',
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
      title: '操作',
      key: 'action',
      render: (record: User) => (
        <Space>
          {record.is_banned ? (
            <Button
              type="primary"
              size="small"
              onClick={() => unbanUser(record.id)}
            >
              解封
            </Button>
          ) : (
            <Popconfirm
              title="确定要封禁这个用户吗？"
              onConfirm={() => banUser(record.id)}
              okText="确定"
              cancelText="取消"
            >
              <Button
                danger
                size="small"
                disabled={record.id === currentUser?.id || record.is_admin}
              >
                封禁
              </Button>
            </Popconfirm>
          )}
          
          {record.is_admin ? (
            <Popconfirm
              title="确定要取消这个用户的管理员权限吗？"
              onConfirm={() => setUserAdmin(record.id, false)}
              okText="确定"
              cancelText="取消"
            >
              <Button size="small" disabled={record.id === currentUser?.id}>
                取消管理员
              </Button>
            </Popconfirm>
          ) : (
            <Popconfirm
              title="确定要设置这个用户为管理员吗？"
              onConfirm={() => setUserAdmin(record.id, true)}
              okText="确定"
              cancelText="取消"
            >
              <Button type="primary" size="small">
                设为管理员
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>用户管理</Title>
      <div style={{ marginBottom: '16px', color: '#666' }}>
        用户列表默认按注册时间由近及远排序，点击列标题可重新排序
      </div>
      
      {/* 统计信息 */}
      {stats && (
        <Row gutter={16} style={{ marginBottom: '24px' }}>
          <Col span={6}>
            <Card>
              <Statistic title="总用户数" value={stats.total_users} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="活跃用户" value={stats.active_users} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="封禁用户" value={stats.banned_users} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="管理员" value={stats.admin_users} />
            </Card>
          </Col>
        </Row>
      )}

      {/* 搜索和过滤 */}
      <Card style={{ marginBottom: '16px' }}>
        <Space>
          <Search
            placeholder="搜索用户名或邮箱"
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
            <Option value="all">全部</Option>
            <Option value="active">正常</Option>
            <Option value="banned">封禁</Option>
          </Select>
          <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
            刷新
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
              `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
          }}
          onChange={handleTableChange}
        />
      </Card>
    </div>
  );
};

export default UserManagement;
