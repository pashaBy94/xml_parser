
const fs = require("fs");

// Данные для генерации
const names = [
    "Иван", "Мария", "Алексей", "Елена", "Дмитрий",
    "Анна", "Сергей", "Ольга", "Андрей", "Наталья"
];

const surnames = [
    "Иванов", "Петрова", "Сидоров", "Смирнова",
    "Козлов", "Попова", "Волков", "Соколова"
];

const patronymics = [
    "Иванович", "Сергеевна", "Александрович",
    "Петровна", "Андреевич", "Игоревна"
];

const positions = [
    "Менеджер", "Бухгалтер", "Программист",
    "Аналитик", "Дизайнер", "HR-специалист"
];

const departments = [
    "Продажи", "Финансы", "IT", "Маркетинг",
    "Кадры", "Управление"
];

const cities = [
    "Москва", "Казань", "Санкт-Петербург",
    "Екатеринбург", "Новосибирск"
];

const education = [
    "Высшее", "Среднее", "Магистратура"
];

function random(array) {
    return array[Math.floor(Math.random() * array.length)];
}

function randomNumber(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Экранирование специальных XML-символов
function escapeXML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

// Создание XML
let xml = `<?xml version="1.0" encoding="UTF-8"?>
<table>
    <rows>
`;

for (let i = 1; i <= 30000; i++) {
    const firstName = random(names);
    const surname = random(surnames);
    const city = random(cities);

    const employee = {
        ID: i,
        Имя: firstName,
        Фамилия: surname,
        Отчество: random(patronymics),
        Возраст: randomNumber(20, 60),
        Пол: random(["Мужской", "Женский"]),
        Должность: random(positions),
        Отдел: random(departments),
        Зарплата: randomNumber(40000, 200000),
        ДатаПриема: `${randomNumber(2018, 2025)}-${String(randomNumber(1, 12)).padStart(2, "0")}-${String(randomNumber(1, 28)).padStart(2, "0")}`,
        Email: `employee${i}@example.com`,
        Телефон: `+7999${String(i).padStart(7, "0")}`,
        Город: city,
        Адрес: `Улица Ленина, дом ${randomNumber(1, 100)}`,
        Индекс: randomNumber(100000, 699999),
        Образование: random(education),
        ОпытРаботы: randomNumber(1, 30),
        ТипЗанятости: random(["Полная", "Частичная"]),
        Статус: random(["Работает", "В отпуске"]),
        График: random(["5/2", "2/2", "Удалённо"])
    };

    xml += `        <row id="${i}">\n`;

    for (const [key, value] of Object.entries(employee)) {
        xml += `            <${key}>${escapeXML(value)}</${key}>\n`;
    }

    xml += `        </row>\n`;
}

xml += `    </rows>
</table>`;

// Сохранение файла
fs.writeFileSync("employees.xml", xml, "utf8");

console.log("XML-файл employees.xml успешно создан!");
console.log("Количество работников: 30000");
console.log("Количество колонок: 20");
