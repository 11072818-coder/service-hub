from database import SessionLocal
import models

def add_new_data():
    db = SessionLocal()
    
    
    services = [
        models.ServiceType(name="Шиномонтаж та балансування", base_duration_minutes=45),
        models.ServiceType(name="Комп'ютерна діагностика двигуна", base_duration_minutes=60),
        models.ServiceType(name="Заміна масла та фільтрів", base_duration_minutes=30),
    ]
    db.add_all(services)

    
    masters = [
        models.Master(full_name="Віталій Колісник", specialization="Шиномонтажник"),
        models.Master(full_name="Андрій Моторний", specialization="Моторист"),
        models.Master(full_name="Дмитро Мастило", specialization="Майстер ТО"),
    ]
    db.add_all(masters)

    
    posts = [
        models.Post(post_type="Шиномонтажний стенд"),
        models.Post(post_type="Пост моториста"),
        models.Post(post_type="Яма для ТО"),
    ]
    db.add_all(posts)

    db.commit()
    db.close()
    print("Нових майстрів, пости та послуги успішно додано!")

if __name__ == "__main__":
    add_new_data()