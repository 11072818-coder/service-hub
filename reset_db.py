from database import engine, Base, SessionLocal
import models
from sqlalchemy import text

def reset():
    print("Очищення старої бази...")
    Base.metadata.drop_all(bind=engine)
    print("Створення нових таблиць...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    
   
    db.execute(text("INSERT INTO cars (id) VALUES (1)"))
    
    # Послуги
    services = [
        models.ServiceType(name="Діагностика та ремонт ходової", base_duration_minutes=30),
        models.ServiceType(name="Електрика та генератори", base_duration_minutes=30),
        models.ServiceType(name="Шиномонтаж та балансування", base_duration_minutes=30),
        models.ServiceType(name="Комп'ютерна діагностика двигуна", base_duration_minutes=30),
        models.ServiceType(name="Заміна масла та ТО", base_duration_minutes=30),
    ]
    db.add_all(services)

    
    masters = [
        models.Master(full_name="Олександр Петренко", specialization="Ходовик"), # 1
        models.Master(full_name="Іван Коваль", specialization="Ходовик"),        # 2
        models.Master(full_name="Сергій Коваленко", specialization="Електрик"),  # 3
        models.Master(full_name="Михайло Струм", specialization="Електрик"),     # 4
        models.Master(full_name="Віталій Колісник", specialization="Шиномонтаж"),# 5
        models.Master(full_name="Тарас Гума", specialization="Шиномонтаж"),      # 6
        models.Master(full_name="Олег Диск", specialization="Шиномонтаж"),       # 7
        models.Master(full_name="Андрій Моторний", specialization="Моторист"),   # 8
        models.Master(full_name="Павло Чіп", specialization="Моторист"),         # 9
        models.Master(full_name="Дмитро Мастило", specialization="Майстер ТО"),  # 10
        models.Master(full_name="Євген Фільтр", specialization="Майстер ТО"),    # 11
    ]
    db.add_all(masters)

    
    posts = [
        models.Post(post_type="Підйомник №1"),      # 1
        models.Post(post_type="Підйомник №2"),      # 2
        models.Post(post_type="Пост автоелектрика №1"),      # 3
        models.Post(post_type="Пост автоелектрика №2"),      # 4
        models.Post(post_type="Шиномонтажний стенд №1"),     # 5
        models.Post(post_type="Шиномонтажний стенд №2"),     # 6
        models.Post(post_type="Шиномонтажний стенд №3"),     # 7
        models.Post(post_type="Пост діагностики №1"),        # 8
        models.Post(post_type="Пост діагностики №2"),        # 9
        models.Post(post_type="Яма для ТО №1"),              # 10
        models.Post(post_type="Яма для ТО №2"),              # 11
    ]
    db.add_all(posts)
    
    db.commit()
    db.close()
    print("✅ Базу даних ідеально налаштовано! Усі майстри та машина готові.")

if __name__ == "__main__":
    reset()