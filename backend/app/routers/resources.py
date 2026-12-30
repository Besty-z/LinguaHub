import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..config import settings
from ..constants import EXAM_TRACKS, RESOURCE_SOURCES, SKILLS
from ..db import get_db
from ..models import ExerciseQuestion, Learner, Resource
from ..schemas import (
    ResourceFileOut,
    ResourceOfflineIn,
    ResourceOut,
    ResourceUpdateIn,
)
from ..serializers import count_questions, question_payload, resource_payload
from ..services.auth import token_claims
from ..services.numbering import next_business_no
from .common import bearer, get_learner

router = APIRouter(prefix="/api/resources", tags=["学习资料"])

# 线下资料附件：常见图片或 PDF，单个文件不超过 10MB
FILE_CONTENT_TYPES = {
    "image/jpeg": (".jpg", "image"),
    "image/png": (".png", "image"),
    "image/webp": (".webp", "image"),
    "application/pdf": (".pdf", "pdf"),
}
FORMAT_BY_KIND = {"image": "图片", "pdf": "PDF 文档"}
MAX_FILE_BYTES = 10 * 1024 * 1024
FILE_URL_PREFIX = "/media/"
OFFLINE_SOURCE_NAME = "个人上传"


def _check_skills(values: list[str]) -> list[str]:
    skills = list(dict.fromkeys(values))
    for skill in skills:
        if skill not in SKILLS:
            raise HTTPException(status_code=400, detail="技能类别无效")
    return skills


def _check_tracks(values: list[str]) -> list[str]:
    tracks = list(dict.fromkeys(values))
    for track in tracks:
        if track not in EXAM_TRACKS:
            raise HTTPException(status_code=400, detail="考试方向无效")
    return tracks


def _check_file_url(value: str) -> str:
    if not value.startswith(FILE_URL_PREFIX) or ".." in value:
        raise HTTPException(status_code=400, detail="文件地址必须为站内地址")
    return value


def _offline_resource(
    db: Session, resource_no: str, learner: Learner, action: str
) -> Resource:
    """线下资料归属校验：不存在或不属于当前学习者一律 404，线上资料拒绝该类操作。"""

    resource = db.execute(
        select(Resource).where(Resource.resource_no == resource_no)
    ).scalar_one_or_none()
    if resource is None:
        raise HTTPException(status_code=404, detail="资料不存在或已下架")
    if resource.source != "offline":
        raise HTTPException(status_code=400, detail=f"线上资料不能{action}")
    if resource.learner_id != learner.id:
        raise HTTPException(status_code=404, detail="资料不存在或已下架")
    return resource


def _optional_learner(
    db: Session, credentials: HTTPAuthorizationCredentials | None
) -> Learner | None:
    """只读接口用：带令牌时按令牌解析，开发/测试环境回落到演示学习者。"""

    if credentials is not None:
        learner_id, auth_version = token_claims(credentials.credentials)
        learner = db.get(Learner, learner_id)
        if learner is None or learner.auth_version != auth_version:
            raise HTTPException(status_code=401, detail="登录已失效，请重新登录")
        return learner
    if settings.app_environment.lower() in {"development", "dev", "test"}:
        return db.execute(
            select(Learner).where(Learner.learner_no == settings.demo_learner_no)
        ).scalar_one_or_none()
    return None


@router.get(
    "",
    response_model=list[ResourceOut],
    summary="资料目录（线上全局目录 / 线下个人资料，按考试/技能/水平/关键词筛选）",
)
def list_resources(
    source: str = Query(default="online"),
    exam_track: str | None = Query(default=None),
    skill: str | None = Query(default=None),
    level: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=60),
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict]:
    if source not in RESOURCE_SOURCES:
        raise HTTPException(status_code=400, detail="资料类型无效")
    stmt = select(Resource).where(Resource.source == source)
    if source == "online":
        stmt = stmt.where(Resource.permission_status.in_(("verified", "published")))
    else:
        stmt = stmt.where(Resource.learner_id == learner.id)
    if exam_track:
        if exam_track not in EXAM_TRACKS:
            raise HTTPException(status_code=400, detail="考试方向无效")
        stmt = stmt.where(Resource.exam_tracks.contains([exam_track]))
    if skill:
        if skill not in SKILLS:
            raise HTTPException(status_code=400, detail="技能类别无效")
        stmt = stmt.where(Resource.skill_types.contains([skill]))
    if level:
        stmt = stmt.where(Resource.level_range.ilike(f"%{level}%"))
    if q:
        keyword = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Resource.title.ilike(keyword),
                Resource.summary.ilike(keyword),
                Resource.source_name.ilike(keyword),
            )
        )
    # 置顶优先，其次按创建时间倒序
    stmt = stmt.order_by(
        Resource.pinned.desc(), Resource.created_at.desc(), Resource.id.desc()
    )
    resources = list(db.execute(stmt).scalars())
    return [
        resource_payload(resource, count_questions(db, resource.id))
        for resource in resources
    ]


@router.post("/offline", response_model=ResourceOut, summary="新建线下资料")
def create_offline_resource(
    payload: ResourceOfflineIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="请填写资料标题")
    file_url = _check_file_url(payload.file_url) if payload.file_url else None
    file_kind = payload.file_kind if file_url else None
    file_name = (payload.file_name or "").strip() or None
    if file_url is None:
        file_name = None
    resource = Resource(
        resource_no=next_business_no(db, "RES"),
        title=title,
        summary="",
        source_name=OFFLINE_SOURCE_NAME,
        source_url=None,
        exam_tracks=_check_tracks(payload.exam_tracks),
        skill_types=_check_skills(payload.skill_types),
        level_range=None,
        format=FORMAT_BY_KIND.get(file_kind or "", "文字记录"),
        access_method="hosted",
        source="offline",
        learner_id=learner.id,
        note=(payload.note or "").strip() or None,
        file_url=file_url,
        file_name=file_name,
        file_kind=file_kind,
        pinned=False,
    )
    db.add(resource)
    db.commit()
    db.refresh(resource)
    return resource_payload(resource, 0)


@router.post("/offline/file", response_model=ResourceFileOut, summary="上传线下资料文件")
async def upload_offline_file(
    file: UploadFile = File(...),
    learner: Learner = Depends(get_learner),
) -> dict:
    content_type = (file.content_type or "").lower()
    target = FILE_CONTENT_TYPES.get(content_type)
    if target is None:
        raise HTTPException(status_code=400, detail="只支持 JPG、PNG、WEBP 图片或 PDF 文档")
    extension, file_kind = target
    # 多读 1 字节用于判断是否超限，避免把超大文件全部读入内存
    content = await file.read(MAX_FILE_BYTES + 1)
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="文件大小不能超过 10MB")
    if not content:
        raise HTTPException(status_code=400, detail="文件内容为空")

    directory = Path(settings.media_dir) / "resources"
    directory.mkdir(parents=True, exist_ok=True)
    # 文件名一律用随机 UUID，不使用用户上传的原始文件名
    filename = f"{uuid.uuid4().hex}{extension}"
    (directory / filename).write_bytes(content)
    return {
        "file_url": f"{FILE_URL_PREFIX}resources/{filename}",
        "file_name": (file.filename or "未命名文件")[:160],
        "file_kind": file_kind,
    }


@router.patch("/{resource_no}", response_model=ResourceOut, summary="修改线下资料")
@router.post("/{resource_no}", response_model=ResourceOut, summary="小程序修改线下资料")
def update_resource(
    resource_no: str,
    payload: ResourceUpdateIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    resource = _offline_resource(db, resource_no, learner, "修改")
    if payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=400, detail="请填写资料标题")
        resource.title = title
    if payload.note is not None:
        resource.note = payload.note.strip() or None
    if payload.skill_types is not None:
        resource.skill_types = _check_skills(payload.skill_types)
    if payload.exam_tracks is not None:
        resource.exam_tracks = _check_tracks(payload.exam_tracks)
    if payload.pinned is not None:
        resource.pinned = payload.pinned
    db.commit()
    db.refresh(resource)
    return resource_payload(resource, 0)


@router.delete("/{resource_no}", summary="删除线下资料")
def delete_resource(
    resource_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    resource = _offline_resource(db, resource_no, learner, "删除")
    db.delete(resource)
    db.commit()
    return {"resource_no": resource_no, "deleted": True}


@router.get("/{resource_no}", summary="资料详情（含来源与使用条件）")
def get_resource(
    resource_no: str,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict:
    resource = db.execute(
        select(Resource).where(Resource.resource_no == resource_no)
    ).scalar_one_or_none()
    if resource is None:
        raise HTTPException(status_code=404, detail="资料不存在或已下架")
    # 线下资料只对归属学习者可见，越权与不存在同样返回 404
    if resource.source == "offline":
        viewer = _optional_learner(db, credentials)
        if viewer is None or resource.learner_id != viewer.id:
            raise HTTPException(status_code=404, detail="资料不存在或已下架")
    questions = list(
        db.execute(
            select(ExerciseQuestion)
            .where(ExerciseQuestion.resource_id == resource.id)
            .order_by(ExerciseQuestion.question_no)
        ).scalars()
    )
    payload = resource_payload(resource, len(questions))
    payload["questions"] = [question_payload(item) for item in questions]
    return payload
