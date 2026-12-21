export const RECEPTION_MASTER = {
  id: 0,
  name: 'Максим Савченко',
  spec: 'Головний майстер-приймальник',
  login: 'reception',
  postName: 'Зона приймання №0 (Огляд та передача ключів)',
};

export const SERVICE_CATEGORIES = [
  { id: 'all', name: 'Усі послуги' },
  { id: 'diag', name: 'Діагностика' },
  { id: 'to', name: 'ТО та двигун' },
  { id: 'chassis', name: 'Ходова та гальма' },
  { id: 'electro', name: 'Електрика та клімат' },
];

export const SERVICES = [
  {
    id: 1,
    category: 'diag',
    name: 'Комплексна діагностика ходової частини',
    price: 600,
    duration: '45 хв',
    icon: '🔧',
    defaultMasterId: 1,
    defaultPostId: 1,
  },
  {
    id: 2,
    category: 'diag',
    name: 'Комп’ютерна діагностика електронних систем (OBD2)',
    price: 500,
    duration: '40 хв',
    icon: '💻',
    defaultMasterId: 2,
    defaultPostId: 3,
  },
  {
    id: 3,
    category: 'diag',
    name: 'Передпродажна перевірка автомобіля (експерт)',
    price: 1800,
    duration: '90 хв',
    icon: '📋',
    defaultMasterId: 1,
    defaultPostId: 1,
  },
  {
    id: 4,
    category: 'to',
    name: 'Планове ТО (заміна мастила ДВЗ та 3 фільтрів)',
    price: 850,
    duration: '60 хв',
    icon: '🛢️',
    defaultMasterId: 1,
    defaultPostId: 1,
  },
  {
    id: 5,
    category: 'to',
    name: 'Заміна комплекту ГРМ (ремінь/ланцюг, ролики, помпа)',
    price: 3200,
    duration: '180 хв',
    icon: '⚙️',
    defaultMasterId: 4,
    defaultPostId: 4,
  },
  {
    id: 6,
    category: 'to',
    name: 'Заміна мастила в АКПП (часткова або повна)',
    price: 1400,
    duration: '60 хв',
    icon: '🔄',
    defaultMasterId: 4,
    defaultPostId: 4,
  },
  {
    id: 7,
    category: 'chassis',
    name: 'Розвал-сходження 3D (передня та задня вісь)',
    price: 750,
    duration: '60 хв',
    icon: '📐',
    defaultMasterId: 3,
    defaultPostId: 2,
  },
  {
    id: 8,
    category: 'chassis',
    name: 'Заміна гальмівних колодок та дисків (1 вісь)',
    price: 700,
    duration: '60 хв',
    icon: '🛑',
    defaultMasterId: 3,
    defaultPostId: 1,
  },
  {
    id: 9,
    category: 'chassis',
    name: 'Шиномонтаж та балансування (4 колеса R15–R20)',
    price: 1100,
    duration: '60 хв',
    icon: '🛞',
    defaultMasterId: 3,
    defaultPostId: 5,
  },
  {
    id: 10,
    category: 'electro',
    name: 'Заправка та антибактеріальна чистка кондиціонера',
    price: 900,
    duration: '60 хв',
    icon: '❄️',
    defaultMasterId: 5,
    defaultPostId: 3,
  },
  {
    id: 11,
    category: 'electro',
    name: 'Ремонт генератора, стартера та електропроводки',
    price: 1200,
    duration: '90 хв',
    icon: '⚡',
    defaultMasterId: 2,
    defaultPostId: 3,
  },
  {
    id: 12,
    category: 'electro',
    name: 'Регулювання світла фар на оптичному стенді',
    price: 400,
    duration: '30 хв',
    icon: '💡',
    defaultMasterId: 5,
    defaultPostId: 3,
  },
];

export const MASTERS = [
  { id: 1, name: 'Олександр Петренко', spec: 'Ходова, діагностика та ТО', login: 'master1' },
  { id: 2, name: 'Дмитро Коваленко', spec: 'Автоелектрик-діагност', login: 'master2' },
  { id: 3, name: 'Сергій Бондаренко', spec: 'Розвал-сходження, гальма, шиномонтаж', login: 'master3' },
  { id: 4, name: 'Ігор Мельник', spec: 'Моторист та агрегатний ремонт', login: 'master4' },
  { id: 5, name: 'Андрій Ткаченко', spec: 'Системи кондиціонування та автосвітло', login: 'master5' },
];

export const POSTS = [
  { id: 1, name: 'Пост №1 (Двостійковий підйомник 4т)' },
  { id: 2, name: 'Пост №2 (Стенд 3D розвал-сходження)' },
  { id: 3, name: 'Пост №3 (Діагностика, автоелектрика та клімат)' },
  { id: 4, name: 'Пост №4 (Чотиристійковий підйомник для важких авто)' },
  { id: 5, name: 'Пост №5 (Шиномонтаж та балансувальний комплекс)' },
];

export const getServiceById = (id) =>
  SERVICES.find((s) => s.id === Number(id)) || {
    name: `Послуга #${id}`,
    price: 500,
    icon: '🔧',
    duration: '60 хв',
    defaultMasterId: 1,
    defaultPostId: 1,
  };

export const getMasterById = (id) => {
  if (Number(id) === 0) return RECEPTION_MASTER;
  return MASTERS.find((m) => m.id === Number(id)) || { name: `Майстер #${id}`, spec: '' };
};

export const getPostById = (id) => {
  if (Number(id) === 0) return { name: RECEPTION_MASTER.postName };
  return POSTS.find((p) => p.id === Number(id)) || { name: `Пост №${id}` };
};